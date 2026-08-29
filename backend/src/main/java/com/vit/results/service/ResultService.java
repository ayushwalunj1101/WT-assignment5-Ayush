package com.vit.results.service;

import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;
import com.vit.results.dto.ExistsResponse;
import com.vit.results.dto.PagedResponse;
import com.vit.results.dto.ResultRequest;
import com.vit.results.dto.ResultResponse;
import com.vit.results.dto.ResultSummaryResponse;
import com.vit.results.dto.SubjectRequest;
import com.vit.results.exception.DuplicatePrnException;
import com.vit.results.exception.ResourceNotFoundException;
import com.vit.results.mapper.ResultMapper;
import com.vit.results.repository.ResultRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/**
 * Orchestrates the result lifecycle. Every write runs the same four steps in the same order:
 * normalise the request, apply the cross-field rules bean validation cannot express, map to a
 * document, then hand it to {@link GradeCalculator} and save.
 *
 * <p>Normalisation happens here rather than in the controller so that every entry point - a form
 * POST, a PUT, a seeded record - stores the same shape, and so that the uniqueness check compares
 * the value that will actually be written rather than the one that happened to be typed.
 */
@Service
public class ResultService {

    /**
     * The only field names a caller may sort by. A raw parameter must never reach
     * {@code Sort.by}: it would let a caller order the register by any internal field, and would
     * throw on one that does not exist.
     */
    private static final Set<String> SORTABLE_FIELDS =
            Set.of("createdAt", "studentName", "prn", "sgpa", "percentage", "totalMarksObtained");

    /** The same names in the documented order, for the rejection message. */
    private static final String SORTABLE_FIELDS_TEXT =
            "createdAt, studentName, prn, sgpa, percentage, totalMarksObtained";

    private static final String DEFAULT_SORT = "createdAt";
    private static final String PRN_FIELD = "prn";
    private static final String ORDER_ASC = "asc";
    private static final String ORDER_DESC = "desc";

    private static final int DEFAULT_PAGE = 0;
    private static final int DEFAULT_SIZE = 10;
    private static final int MAX_SIZE = 100;

    /** Collapses every run of whitespace, including a pasted tab or newline, to a single space. */
    private static final Pattern WHITESPACE_RUN = Pattern.compile("\\s+");

    private final ResultRepository repository;
    private final ResultMapper mapper;
    private final GradeCalculator calculator;

    public ResultService(ResultRepository repository, ResultMapper mapper, GradeCalculator calculator) {
        this.repository = repository;
        this.mapper = mapper;
        this.calculator = calculator;
    }

    // ------------------------------------------------------------------ writes

    /** Creates a grade sheet. The PRN must not already be taken. */
    public ResultResponse create(ResultRequest request) {
        ResultRequest normalised = normalise(request);
        if (normalised.prn() != null && repository.existsByPrn(normalised.prn())) {
            // Checked before the write so the caller gets the documented 409 with a highlighted
            // prn field, rather than a translated driver error from the unique index.
            throw new DuplicatePrnException(normalised.prn());
        }
        requireDistinctSubjectCodes(normalised.subjects());

        StudentResult document = mapper.toDocument(normalised);
        calculator.apply(document);
        return mapper.toResponse(repository.save(document));
    }

    /**
     * Full replace of one grade sheet. The existing document is loaded and mutated rather than
     * rebuilt, which is what preserves {@code createdAt} through the update; {@code updatedAt} is
     * refreshed by the auditing listener on save.
     */
    public ResultResponse update(String id, ResultRequest request) {
        StudentResult existing = requireById(id);
        ResultRequest normalised = normalise(request);
        String prn = normalised.prn();
        if (prn != null && repository.findFirstByPrnAndIdNot(prn, existing.getId()).isPresent()) {
            // A PRN may be corrected on this record; it may not be moved onto another one.
            throw new DuplicatePrnException(prn);
        }
        requireDistinctSubjectCodes(normalised.subjects());

        mapper.applyRequest(existing, normalised);
        calculator.apply(existing);
        return mapper.toResponse(repository.save(existing));
    }

    /** Deletes one grade sheet, or 404s. A missing record must never answer with a silent 204. */
    public void delete(String id) {
        repository.delete(requireById(id));
    }

    // ------------------------------------------------------------------ reads

    public ResultResponse getById(String id) {
        return mapper.toResponse(requireById(id));
    }

    public ResultResponse getByPrn(String prn) {
        String normalised = normalisePrn(prn);
        StudentResult document = Optional.ofNullable(normalised)
                .flatMap(repository::findByPrn)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No result found for PRN " + normalised + "."));
        return mapper.toResponse(document);
    }

    /** Always answers: "this PRN is free" is a successful lookup, not a missing resource. */
    public ExistsResponse existsByPrn(String prn) {
        String normalised = normalisePrn(prn);
        boolean exists = normalised != null && repository.existsByPrn(normalised);
        return new ExistsResponse(normalised, exists);
    }

    /**
     * The register page. Every parameter is validated here before it can reach Mongo: an
     * unrecognised sort field, order or status is rejected with the documented sentence rather
     * than silently ignored or passed straight through to the query.
     */
    public PagedResponse<ResultSummaryResponse> list(String q, String status, String sort,
                                                     String order, Integer page, Integer size) {
        String query = trimToNull(q);
        ResultStatus resultStatus = parseStatus(status);
        String sortField = parseSort(sort);
        Sort.Direction direction = parseOrder(order);
        int pageNumber = page == null ? DEFAULT_PAGE : page;
        int pageSize = size == null ? DEFAULT_SIZE : size;
        if (pageNumber < 0) {
            throw new IllegalArgumentException("Page number must be zero or greater.");
        }
        if (pageSize < 1 || pageSize > MAX_SIZE) {
            throw new IllegalArgumentException("Page size must be between 1 and " + MAX_SIZE + ".");
        }

        Pageable pageable = PageRequest.of(pageNumber, pageSize, sortOf(sortField, direction));
        Page<StudentResult> found = repository.search(query, resultStatus, pageable);
        List<ResultSummaryResponse> content = new ArrayList<>(found.getNumberOfElements());
        for (StudentResult document : found.getContent()) {
            content.add(mapper.toSummary(document));
        }
        return mapper.toPaged(found, content, sortField,
                direction == Sort.Direction.ASC ? ORDER_ASC : ORDER_DESC);
    }

    // ------------------------------------------------------------------ normalisation

    /**
     * The canonical form of a request: trimmed everywhere, PRN and subject codes uppercased,
     * internal whitespace runs in the free-text names collapsed to one space, a cleared academic
     * year turned into an absent one, and blank credits defaulted.
     */
    private ResultRequest normalise(ResultRequest request) {
        List<SubjectRequest> subjects = null;
        if (request.subjects() != null) {
            subjects = new ArrayList<>(request.subjects().size());
            for (SubjectRequest subject : request.subjects()) {
                if (subject == null) {
                    // A JSON null inside the array satisfies @Size and slips past the cascaded
                    // @Valid, so it has to be rejected here instead of reaching the mapper.
                    throw new IllegalArgumentException("Exactly four subjects are required.");
                }
                subjects.add(normalise(subject));
            }
        }
        return new ResultRequest(
                normalisePrn(request.prn()),
                collapseWhitespace(request.studentName()),
                collapseWhitespace(request.programme()),
                request.semester(),
                trimToNull(request.academicYear()),
                subjects);
    }

    private SubjectRequest normalise(SubjectRequest subject) {
        String code = trimToNull(subject.code());
        return new SubjectRequest(
                code == null ? null : code.toUpperCase(Locale.ROOT),
                collapseWhitespace(subject.name()),
                subject.credits() == null ? GradeCalculator.DEFAULT_CREDITS : subject.credits(),
                subject.mseMarks(),
                subject.eseMarks());
    }

    private static String normalisePrn(String prn) {
        String trimmed = trimToNull(prn);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String collapseWhitespace(String value) {
        String trimmed = trimToNull(value);
        return trimmed == null ? null : WHITESPACE_RUN.matcher(trimmed).replaceAll(" ");
    }

    // ------------------------------------------------------------------ cross-field rules

    /**
     * Codes have already been uppercased by {@link #normalise(SubjectRequest)}, so plain equality
     * here is exactly the case-insensitive comparison the contract asks for.
     */
    private static void requireDistinctSubjectCodes(List<SubjectRequest> subjects) {
        if (subjects == null) {
            return;
        }
        Set<String> seen = new HashSet<>(subjects.size());
        for (SubjectRequest subject : subjects) {
            if (subject.code() != null && !seen.add(subject.code())) {
                throw new IllegalArgumentException("Subject codes must be unique.");
            }
        }
    }

    // ------------------------------------------------------------------ parameter parsing

    private static ResultStatus parseStatus(String status) {
        String value = trimToNull(status);
        if (value == null) {
            return null;
        }
        for (ResultStatus candidate : ResultStatus.values()) {
            if (candidate.name().equalsIgnoreCase(value)) {
                return candidate;
            }
        }
        throw new IllegalArgumentException("Invalid value '" + value
                + "' for parameter 'status'. Allowed values: PASS, ATKT, FAIL.");
    }

    private static String parseSort(String sort) {
        String value = trimToNull(sort);
        if (value == null) {
            return DEFAULT_SORT;
        }
        if (!SORTABLE_FIELDS.contains(value)) {
            throw new IllegalArgumentException("Invalid value '" + value
                    + "' for parameter 'sort'. Allowed values: " + SORTABLE_FIELDS_TEXT + ".");
        }
        return value;
    }

    private static Sort.Direction parseOrder(String order) {
        String value = trimToNull(order);
        if (value == null) {
            return Sort.Direction.DESC;
        }
        if (ORDER_ASC.equalsIgnoreCase(value)) {
            return Sort.Direction.ASC;
        }
        if (ORDER_DESC.equalsIgnoreCase(value)) {
            return Sort.Direction.DESC;
        }
        throw new IllegalArgumentException("Invalid value '" + value
                + "' for parameter 'order'. Allowed values: asc, desc.");
    }

    /**
     * Appends the unique PRN as a final tie-breaker. Without it two students on the same SGPA
     * have no defined order between them, and a row can appear twice - or never - while the user
     * pages through the register.
     */
    private static Sort sortOf(String field, Sort.Direction direction) {
        Sort sort = Sort.by(direction, field);
        return PRN_FIELD.equals(field) ? sort : sort.and(Sort.by(Sort.Direction.ASC, PRN_FIELD));
    }

    // ------------------------------------------------------------------ lookup

    private StudentResult requireById(String id) {
        return loadById(id).orElseThrow(() -> new ResourceNotFoundException(
                "No result found with id " + trimToNull(id) + "."));
    }

    private Optional<StudentResult> loadById(String id) {
        String value = trimToNull(id);
        if (value == null) {
            return Optional.empty();
        }
        try {
            return repository.findById(value);
        } catch (IllegalArgumentException ex) {
            // An id the mapping layer cannot even parse identifies no document, which is a 404
            // for the caller and not a 500.
            return Optional.empty();
        }
    }
}
