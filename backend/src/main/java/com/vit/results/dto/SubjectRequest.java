package com.vit.results.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * One subject as typed by a clerk: raw inputs only.
 *
 * <p>There is deliberately no {@code totalMarks}, {@code grade}, {@code gradePoint},
 * {@code gradePointsEarned} or {@code status} component. Those are derived by
 * {@code GradeCalculator} on every write, so a client cannot inject a grade it did not earn.
 * Every numeric component is a boxed {@link Integer}: a primitive would default to 0 and
 * {@code @NotNull} could never fire, silently fabricating a zero score for a missing field.
 */
public record SubjectRequest(

        @NotBlank(message = "Subject code is required.")
        @Pattern(regexp = "^[A-Za-z]{2,4}[0-9]{3,4}$",
                message = "Subject code must be 2 to 4 letters followed by 3 or 4 digits, for example CS3215.")
        String code,

        @NotBlank(message = "Subject name is required.")
        @Size(min = 3, max = 60, message = "Subject name must be between 3 and 60 characters.")
        String name,

        // Optional: null is left to ResultService, which normalises it to the 4-credit default.
        // @Min/@Max both pass on null, so no constraint has to be relaxed to allow that.
        @Min(value = 1, message = "Credits must be between 1 and 6.")
        @Max(value = 6, message = "Credits must be between 1 and 6.")
        Integer credits,

        @NotNull(message = "MSE marks are required.")
        @Min(value = 0, message = "MSE marks must be between 0 and 30.")
        @Max(value = 30, message = "MSE marks must be between 0 and 30.")
        Integer mseMarks,

        @NotNull(message = "ESE marks are required.")
        @Min(value = 0, message = "ESE marks must be between 0 and 70.")
        @Max(value = 70, message = "ESE marks must be between 0 and 70.")
        Integer eseMarks
) {
}
