package com.vit.results.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * The body of both {@code POST /api/results} and {@code PUT /api/results/{id}} — raw inputs only.
 *
 * <p>No {@code totalMarksObtained}, {@code percentage}, {@code sgpa} or {@code resultStatus}
 * component exists here; every one of those is recomputed from the marks immediately before
 * {@code save()}. With {@code fail-on-unknown-properties=false}, a client that posts them anyway
 * has them ignored rather than rejected.
 *
 * <p>{@code List<@Valid SubjectRequest>} cascades the element constraints through the container,
 * which is what produces the {@code subjects[0].mseMarks} property paths the form keys its inputs
 * by. Annotating the list itself with {@code @Valid} would not do that.
 */
public record ResultRequest(

        @NotBlank(message = "PRN is required.")
        @Pattern(regexp = "^[0-9]{3}[A-Za-z][0-9][A-Za-z][0-9]{4}$",
                message = "PRN must follow the VIT Pune format 122B1F0034 - three digits, a letter, a digit, a letter, then four digits.")
        String prn,

        @NotBlank(message = "Student name is required.")
        @Size(min = 3, max = 60, message = "Student name must be between 3 and 60 characters.")
        @Pattern(regexp = "^[A-Za-z][A-Za-z .'-]*$",
                message = "Student name may contain only letters, spaces, apostrophes, hyphens and full stops.")
        String studentName,

        @NotBlank(message = "Programme is required.")
        @Size(min = 2, max = 80, message = "Programme must be between 2 and 80 characters.")
        String programme,

        @NotNull(message = "Semester is required.")
        @Min(value = 1, message = "Semester must be between 1 and 8.")
        @Max(value = 8, message = "Semester must be between 1 and 8.")
        Integer semester,

        // Optional. The empty-string alternative in the pattern lets a cleared form field through;
        // ResultService turns "" into null before persisting.
        @Pattern(regexp = "^$|^[0-9]{4}-[0-9]{2}$",
                message = "Academic year must be in the format 2025-26.")
        String academicYear,

        @NotNull(message = "Subject list is required.")
        @Size(min = 4, max = 4, message = "Exactly four subjects are required.")
        List<@Valid SubjectRequest> subjects
) {
}
