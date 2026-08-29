package com.vit.results.dto;

import java.time.Instant;
import java.util.List;

/**
 * The dashboard payload, aggregated in Java from stored fields only.
 *
 * <p>An empty collection still returns 200 with every number zero, {@code topper} null,
 * the eight zero-count grade rows and an empty {@code subjectAverages}.
 */
public record StatisticsResponse(
        Integer totalStudents,
        Integer passCount,
        Integer atktCount,
        Integer failCount,
        Double passPercentage,
        Double classAverageMarks,
        Double classAveragePercentage,
        Double classAverageSgpa,
        Double highestSgpa,
        Double lowestSgpa,
        TopperResponse topper,
        List<GradeCountResponse> gradeDistribution,
        List<SubjectAverageResponse> subjectAverages,
        Instant generatedAt
) {
    public StatisticsResponse {
        gradeDistribution = (gradeDistribution == null) ? List.of() : List.copyOf(gradeDistribution);
        subjectAverages = (subjectAverages == null) ? List.of() : List.copyOf(subjectAverages);
    }
}
