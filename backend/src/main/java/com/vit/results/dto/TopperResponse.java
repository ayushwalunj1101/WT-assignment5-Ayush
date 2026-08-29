package com.vit.results.dto;

/**
 * The highest-ranked student on the dashboard: highest {@code sgpa}, tie broken by the higher
 * {@code totalMarksObtained} and then by lexicographic {@code prn}.
 *
 * <p>Serialised as {@code null} when the collection is empty, which is why
 * {@code spring.jackson.default-property-inclusion} must be {@code always} — under
 * {@code non_null} the key would vanish and the dashboard could not tell "no data" from a bug.
 */
public record TopperResponse(
        String id,
        String prn,
        String studentName,
        Double sgpa,
        Double percentage,
        Integer totalMarksObtained
) {
}
