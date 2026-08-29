package com.vit.results.dto;

/**
 * One field-specific failure inside {@link ApiError}.
 *
 * <p>{@code field} is the Bean Validation property path exactly as the frontend keys its inputs —
 * {@code prn}, or {@code subjects[0].mseMarks} for a nested one. {@code rejectedValue} is
 * {@link Object} because it carries whatever the client actually sent: a String, a number, or
 * null for a missing value, and null must survive serialisation.
 */
public record ApiFieldError(
        String field,
        String message,
        Object rejectedValue
) {
}
