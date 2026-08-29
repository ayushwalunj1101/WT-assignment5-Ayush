package com.vit.results.dto;

import java.util.List;

/**
 * The reference payload of {@code GET /api/meta/grade-scale}.
 *
 * <p>The frontend reads the marks ceilings from here to set its input {@code max} attributes and
 * to render the legend, so the two sides of the application can never disagree about the scale.
 * {@code MetaController} builds {@code grades} from {@code Grade.values()} rather than restating
 * the numbers as literals.
 */
public record GradeScaleResponse(
        String gradingScheme,
        String institute,
        Integer subjectCount,
        Integer mseMaxMarks,
        Integer eseMaxMarks,
        Integer subjectMaxMarks,
        Integer totalMaxMarks,
        Integer subjectPassMark,
        Integer defaultCredits,
        Integer minCredits,
        Integer maxCredits,
        Integer semesterCredits,
        Integer atktThreshold,
        String note,
        List<GradeBandResponse> grades
) {
    public GradeScaleResponse {
        grades = (grades == null) ? List.of() : List.copyOf(grades);
    }
}
