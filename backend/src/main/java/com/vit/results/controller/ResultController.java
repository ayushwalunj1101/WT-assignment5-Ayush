package com.vit.results.controller;

import java.net.URI;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.vit.results.dto.ExistsResponse;
import com.vit.results.dto.PagedResponse;
import com.vit.results.dto.ResultRequest;
import com.vit.results.dto.ResultResponse;
import com.vit.results.dto.ResultSummaryResponse;
import com.vit.results.dto.StatisticsResponse;
import com.vit.results.service.ResultService;
import com.vit.results.service.StatisticsService;

/**
 * The eight result endpoints under {@code /api/results}.
 *
 * <p>This class is deliberately thin: it binds and validates the HTTP surface, hands the
 * request to a service and turns the answer into a status code. No arithmetic, no
 * normalisation of the request body and no database access happen here — the grade rules
 * live in {@code GradeCalculator}, the trimming and upper-casing in {@link ResultService},
 * and every failure is turned into the shared error envelope by {@code GlobalExceptionHandler}.
 *
 * <p>{@code @Validated} is what makes the {@code @Min}/{@code @Max} constraints on the query
 * parameters fire at all; without it they are inert annotations. The resulting failure
 * reaches the handler as a {@code HandlerMethodValidationException} on Spring Framework 6.1
 * or a {@code ConstraintViolationException} on the proxy path, and both are mapped to
 * {@code INVALID_PARAMETER}.
 */
@RestController
@RequestMapping("/api/results")
@Validated
public class ResultController {

    /**
     * The search term is capped rather than rejected. An over-long {@code q} is not one of
     * the parameter failures the API contract defines, so there is no sanctioned message to
     * return for it, and 60 characters already exceeds any PRN or student name. The cap also
     * bounds the regular expression the search repository builds from it.
     */
    private static final int MAX_QUERY_LENGTH = 60;

    private final ResultService resultService;
    private final StatisticsService statisticsService;

    public ResultController(ResultService resultService, StatisticsService statisticsService) {
        this.resultService = resultService;
        this.statisticsService = statisticsService;
    }

    /** 1. Create one grade sheet. */
    @PostMapping
    public ResponseEntity<ResultResponse> create(@Valid @RequestBody ResultRequest request) {
        ResultResponse saved = resultService.create(request);
        // A root-relative Location, exactly as the contract prints it. WebConfig adds it to
        // exposedHeaders, otherwise a cross-origin browser client cannot read it back.
        return ResponseEntity.created(URI.create("/api/results/" + saved.id())).body(saved);
    }

    /**
     * 2. The register: a paged, searchable, sortable summary projection.
     *
     * <p>{@code status}, {@code sort} and {@code order} are passed through as raw text on
     * purpose — {@link ResultService} owns the allow-lists and the exact rejection sentences,
     * so a value this method never heard of can never reach {@code Sort.by}.
     */
    @GetMapping
    public PagedResponse<ResultSummaryResponse> list(
            @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "status", required = false) String status,
            @RequestParam(name = "sort", defaultValue = "createdAt") String sort,
            @RequestParam(name = "order", defaultValue = "desc") String order,
            @RequestParam(name = "page", defaultValue = "0")
            @Min(value = 0, message = "Page number must be zero or greater.")
            Integer page,
            @RequestParam(name = "size", defaultValue = "10")
            @Min(value = 1, message = "Page size must be between 1 and 100.")
            @Max(value = 100, message = "Page size must be between 1 and 100.")
            Integer size) {

        return resultService.list(searchTerm(q), status, sort, order, page, size);
    }

    /**
     * 8. Dashboard aggregates. Declared before {@code /{id}} for readers; Spring MVC ranks a
     * literal segment above a path variable regardless of declaration order, so
     * {@code /api/results/statistics} can never be read as an id.
     */
    @GetMapping("/statistics")
    public StatisticsResponse statistics() {
        return statisticsService.getStatistics();
    }

    /** 4. Lookup by PRN. The service trims and upper-cases the value before querying. */
    @GetMapping("/prn/{prn}")
    public ResultResponse getByPrn(@PathVariable("prn") String prn) {
        return resultService.getByPrn(prn);
    }

    /** 5. The form's duplicate check. Always 200 — "not found" is an answer here, not an error. */
    @GetMapping("/prn/{prn}/exists")
    public ExistsResponse existsByPrn(@PathVariable("prn") String prn) {
        return resultService.existsByPrn(prn);
    }

    /**
     * 3. One full grade sheet by Mongo id. The path variable carries no regular expression:
     * a syntactically invalid ObjectId has to come back as a 404 naming the id, and a pattern
     * mismatch would instead produce the generic "No endpoint exists at this path."
     */
    @GetMapping("/{id}")
    public ResultResponse getById(@PathVariable("id") String id) {
        return resultService.getById(id);
    }

    /** 6. Full replace. Every computed value is recomputed; {@code createdAt} is preserved. */
    @PutMapping("/{id}")
    public ResultResponse update(@PathVariable("id") String id,
                                 @Valid @RequestBody ResultRequest request) {
        return resultService.update(id, request);
    }

    /** 7. Delete. 204 with an empty body; a missing id is a 404, never a silent success. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable("id") String id) {
        resultService.delete(id);
        return ResponseEntity.noContent().build();
    }

    /**
     * Trims the search term, treats a blank one as absent and caps its length. This is the one
     * piece of input shaping the controller does, because it protects the query itself rather
     * than the document being stored.
     */
    private static String searchTerm(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= MAX_QUERY_LENGTH
                ? trimmed
                : trimmed.substring(0, MAX_QUERY_LENGTH);
    }
}
