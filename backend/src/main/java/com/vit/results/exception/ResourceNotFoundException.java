package com.vit.results.exception;

/**
 * Thrown when a lookup by Mongo id or by PRN finds no document.
 *
 * <p>The message is the caller-facing sentence — {@code "No result found with id {id}."} or
 * {@code "No result found for PRN {prn}."} — because {@code GlobalExceptionHandler} copies it
 * straight into the error envelope. It must therefore never carry internal detail.
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
