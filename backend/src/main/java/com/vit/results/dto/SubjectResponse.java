package com.vit.results.dto;

/**
 * One row of the grade card: the marks as entered plus everything
 * {@code GradeCalculator} derived from them and stored on the document.
 *
 * <p>{@code grade} and {@code status} are carried as {@link String} rather than the domain enums
 * so the wire format stays independent of the enum declarations; the mapper passes
 * {@code Grade.name()} and {@code SubjectStatus.name()}.
 */
public record SubjectResponse(
        String code,
        String name,
        Integer credits,
        Integer mseMarks,
        Integer eseMarks,
        Integer totalMarks,
        String grade,
        Integer gradePoint,
        Integer gradePointsEarned,
        String status
) {
}
