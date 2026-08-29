package com.vit.results.dto;

/**
 * Class performance in one subject, grouped by subject code ascending.
 *
 * <p>The averages arrive already rounded to two decimal places (BigDecimal, HALF_UP) so no
 * consumer has to decide how to round a mark.
 */
public record SubjectAverageResponse(
        String code,
        String name,
        Integer studentCount,
        Double averageMse,
        Double averageEse,
        Double averageTotal,
        Integer passCount,
        Integer failCount
) {
}
