package com.vit.results.mapper;

import com.vit.results.domain.StudentResult;
import com.vit.results.domain.SubjectResult;
import com.vit.results.dto.PagedResponse;
import com.vit.results.dto.ResultRequest;
import com.vit.results.dto.ResultResponse;
import com.vit.results.dto.ResultSummaryResponse;
import com.vit.results.dto.SubjectRequest;
import com.vit.results.dto.SubjectResponse;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Component;

/**
 * Translation between the wire records and the {@code results} documents, and nothing else.
 *
 * <p>Every method here is a field-for-field copy. No rule is applied, no value is derived and no
 * arithmetic is performed: normalisation belongs to {@code ResultService} and every computed
 * figure belongs to {@code GradeCalculator}. Keeping this class dull is what makes it possible
 * to answer "where does this number come from?" with a single class name.
 */
@Component
public class ResultMapper {

    /** A new document carrying only the raw, client-supplied inputs; the derived fields stay null. */
    public StudentResult toDocument(ResultRequest request) {
        return new StudentResult(
                request.prn(),
                request.studentName(),
                request.programme(),
                request.semester(),
                request.academicYear(),
                toSubjectDocuments(request.subjects()));
    }

    /**
     * Copies a request onto an existing document for a PUT. {@code id}, {@code createdAt} and the
     * derived fields are untouched here: the id and creation timestamp must survive the replace,
     * and the derived fields are about to be overwritten wholesale by the grade calculator.
     */
    public void applyRequest(StudentResult target, ResultRequest request) {
        target.setPrn(request.prn());
        target.setStudentName(request.studentName());
        target.setProgramme(request.programme());
        target.setSemester(request.semester());
        target.setAcademicYear(request.academicYear());
        // Replaced outright rather than merged row by row: a recycled SubjectResult could keep a
        // grade derived from marks that the new request no longer contains.
        target.setSubjects(toSubjectDocuments(request.subjects()));
    }

    /** The full grade card. Derived values are read straight off the document, never recomputed. */
    public ResultResponse toResponse(StudentResult document) {
        if (document == null) {
            return null;
        }
        List<SubjectResult> subjects = document.getSubjects();
        List<SubjectResponse> rows = new ArrayList<>(subjects == null ? 0 : subjects.size());
        if (subjects != null) {
            for (SubjectResult subject : subjects) {
                if (subject != null) {
                    rows.add(toSubjectResponse(subject));
                }
            }
        }
        return new ResultResponse(
                document.getId(),
                document.getPrn(),
                document.getStudentName(),
                document.getProgramme(),
                document.getSemester(),
                document.getAcademicYear(),
                rows,
                document.getTotalMarksObtained(),
                document.getMaxMarks(),
                document.getPercentage(),
                document.getTotalCredits(),
                document.getTotalGradePoints(),
                document.getSgpa(),
                document.getResultStatus() == null ? null : document.getResultStatus().name(),
                document.getSubjectsPassed(),
                document.getSubjectsFailed(),
                document.getGradingScheme(),
                document.getCreatedAt(),
                document.getUpdatedAt());
    }

    /** One register row: the same document without its four embedded subjects. */
    public ResultSummaryResponse toSummary(StudentResult document) {
        if (document == null) {
            return null;
        }
        return new ResultSummaryResponse(
                document.getId(),
                document.getPrn(),
                document.getStudentName(),
                document.getProgramme(),
                document.getSemester(),
                document.getAcademicYear(),
                document.getTotalMarksObtained(),
                document.getMaxMarks(),
                document.getPercentage(),
                document.getSgpa(),
                document.getResultStatus() == null ? null : document.getResultStatus().name(),
                document.getSubjectsFailed(),
                document.getUpdatedAt());
    }

    /**
     * Flattens a Spring {@code Page} into the documented envelope. {@code content} is passed in
     * already mapped so the caller decides which projection a page carries, and {@code sort} and
     * {@code order} are the validated values echoed back for the table header to render from.
     *
     * @param <T> element type of the page content
     */
    public <T> PagedResponse<T> toPaged(Page<?> page, List<T> content, String sort, String order) {
        return new PagedResponse<>(
                content,
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isFirst(),
                page.isLast(),
                sort,
                order);
    }

    private static List<SubjectResult> toSubjectDocuments(List<SubjectRequest> subjects) {
        if (subjects == null) {
            return new ArrayList<>();
        }
        List<SubjectResult> documents = new ArrayList<>(subjects.size());
        for (SubjectRequest subject : subjects) {
            documents.add(new SubjectResult(
                    subject.code(),
                    subject.name(),
                    subject.credits(),
                    subject.mseMarks(),
                    subject.eseMarks()));
        }
        return documents;
    }

    private static SubjectResponse toSubjectResponse(SubjectResult subject) {
        return new SubjectResponse(
                subject.getCode(),
                subject.getName(),
                subject.getCredits(),
                subject.getMseMarks(),
                subject.getEseMarks(),
                subject.getTotalMarks(),
                subject.getGrade() == null ? null : subject.getGrade().name(),
                subject.getGradePoint(),
                subject.getGradePointsEarned(),
                subject.getStatus() == null ? null : subject.getStatus().name());
    }
}
