package com.vit.results.dto;

import java.time.Instant;

/**
 * One row of the register table.
 *
 * <p>Deliberately carries no {@code subjects} array: the list screen renders a page of these and
 * would otherwise ship four embedded subject documents per student it never displays.
 */
public record ResultSummaryResponse(
        String id,
        String prn,
        String studentName,
        String programme,
        Integer semester,
        String academicYear,
        Integer totalMarksObtained,
        Integer maxMarks,
        Double percentage,
        Double sgpa,
        String resultStatus,
        Integer subjectsFailed,
        Instant updatedAt
) {
}
