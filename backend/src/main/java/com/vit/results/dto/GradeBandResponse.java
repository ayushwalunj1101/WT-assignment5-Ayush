package com.vit.results.dto;

/**
 * One row of the grade legend, built from a {@code Grade} enum constant.
 *
 * <p>The band boundaries are an adopted absolute-grading table, not published policy — VIT Pune
 * publishes the grade points and the 40% pass floor only. The disclaimer travels with the scale
 * in {@link GradeScaleResponse#note()}.
 */
public record GradeBandResponse(
        String grade,
        Integer minTotal,
        Integer maxTotal,
        Integer gradePoint,
        String description
) {
}
