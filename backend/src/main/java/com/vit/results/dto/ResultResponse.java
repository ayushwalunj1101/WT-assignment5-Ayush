package com.vit.results.dto;

import java.time.Instant;
import java.util.List;

/**
 * The full grade card — returned by POST, PUT, GET one and GET by PRN.
 *
 * <p>Every derived value is read straight off the stored document; nothing on this record is
 * computed at serialisation time, so a card is a faithful record of the moment it was issued.
 */
public record ResultResponse(
        String id,
        String prn,
        String studentName,
        String programme,
        Integer semester,
        String academicYear,
        List<SubjectResponse> subjects,
        Integer totalMarksObtained,
        Integer maxMarks,
        Double percentage,
        Integer totalCredits,
        Integer totalGradePoints,
        Double sgpa,
        String resultStatus,
        Integer subjectsPassed,
        Integer subjectsFailed,
        String gradingScheme,
        Instant createdAt,
        Instant updatedAt
) {
}
