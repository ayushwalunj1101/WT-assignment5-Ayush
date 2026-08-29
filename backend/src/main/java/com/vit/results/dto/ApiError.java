package com.vit.results.dto;

import java.time.Instant;
import java.util.List;

/**
 * The one error envelope every failure path returns, from a 400 to a 500.
 *
 * <p>{@code error} is a machine code in SCREAMING_SNAKE_CASE ({@code VALIDATION_FAILED},
 * {@code DUPLICATE_PRN}, …) that the client switches on; {@code message} is the human sentence.
 * A stack trace or exception class name must never reach either.
 */
public record ApiError(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        List<ApiFieldError> fieldErrors
) {
    /**
     * {@code fieldErrors} is contractual: the client iterates it unconditionally, so a null can
     * never reach the wire — an error with nothing field-specific carries an empty array. The copy
     * also stops a caller mutating a list it already handed over.
     */
    public ApiError {
        fieldErrors = (fieldErrors == null) ? List.of() : List.copyOf(fieldErrors);
    }

    /** For errors with nothing field-specific to highlight: 404, 405, 500. */
    public static ApiError of(int status, String error, String message, String path) {
        return new ApiError(Instant.now(), status, error, message, path, List.of());
    }

    /** For errors the form can highlight: 400 VALIDATION_FAILED, 409 DUPLICATE_PRN. */
    public static ApiError of(int status, String error, String message, String path,
                              List<ApiFieldError> fieldErrors) {
        return new ApiError(Instant.now(), status, error, message, path, fieldErrors);
    }
}
