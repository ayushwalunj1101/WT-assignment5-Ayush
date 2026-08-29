package com.vit.results.dto;

/**
 * One bar of the dashboard's grade distribution — a subject-level count, so the eight counts
 * sum to four times the number of students.
 *
 * <p>{@code StatisticsService} emits all eight grades in the fixed order AA…FF including zero
 * counts, so the chart's axis never shifts between refreshes.
 */
public record GradeCountResponse(
        String grade,
        Integer gradePoint,
        Integer count
) {
}
