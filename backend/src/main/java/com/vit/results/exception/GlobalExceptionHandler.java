package com.vit.results.exception;

import com.vit.results.dto.ApiError;
import com.vit.results.dto.ApiFieldError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.core.MethodParameter;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.validation.ObjectError;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Turns every failure in the application into the one documented error envelope:
 * {@code {timestamp, status, error, message, path, fieldErrors}}, where {@code error} is a
 * SCREAMING_SNAKE machine code and {@code fieldErrors} is always present and sorted by field.
 *
 * <p>This class deliberately does <strong>not</strong> extend
 * {@code ResponseEntityExceptionHandler}. That base class already declares handlers for
 * {@code MethodArgumentNotValidException} and several others below; declaring them here as well
 * makes Spring fail at startup with "Ambiguous @ExceptionHandler method mapped for ...".
 *
 * <p>No handler puts the message of an unknown throwable into {@code message} - that is how stack
 * frames and internal class names leak to a browser. The throwable goes to the log instead,
 * together with the request path.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    private static final String VALIDATION_FAILED = "VALIDATION_FAILED";
    private static final String MALFORMED_REQUEST = "MALFORMED_REQUEST";
    private static final String INVALID_PARAMETER = "INVALID_PARAMETER";
    private static final String RESULT_NOT_FOUND = "RESULT_NOT_FOUND";
    private static final String METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED";
    private static final String DUPLICATE_PRN = "DUPLICATE_PRN";
    private static final String INTERNAL_ERROR = "INTERNAL_ERROR";

    private static final String VALIDATION_FAILED_MESSAGE =
            "Request validation failed. Please correct the highlighted fields.";
    private static final String MALFORMED_REQUEST_MESSAGE =
            "The request body could not be read. Please send valid JSON.";
    private static final String INVALID_PARAMETER_MESSAGE =
            "One or more request parameters are invalid.";
    private static final String NO_ENDPOINT_MESSAGE = "No endpoint exists at this path.";
    private static final String INTERNAL_ERROR_MESSAGE =
            "An unexpected error occurred. Please try again.";
    private static final String DUPLICATE_PRN_FALLBACK_MESSAGE =
            "A result already exists for this PRN.";

    private static final String PRN_FIELD = "prn";

    /**
     * Cross-field rules the service enforces after bean validation has already passed. There is no
     * dedicated exception type for them, so the service signals them with an
     * {@link IllegalArgumentException} carrying the contract sentence verbatim; this table maps
     * that sentence back to the form field it belongs to, so the failure still reaches the client
     * as a 400 VALIDATION_FAILED with a usable {@code fieldErrors} entry rather than as a bare
     * parameter complaint. Any other IllegalArgumentException is treated as a rejected parameter.
     */
    private static final Map<String, String> SERVICE_FIELD_RULES =
            Map.of("Subject codes must be unique.", "subjects");

    /**
     * Pulls the offending value out of a driver-level duplicate-key message, which ends in
     * {@code dup key: { prn: "122B1F0034" }}. Only a safety net: the uniqueness check in the
     * service normally raises {@link DuplicatePrnException} long before the index fires.
     */
    private static final Pattern DUPLICATE_KEY_PRN =
            Pattern.compile("\"?prn\"?\\s*:\\s*\"([^\"]+)\"");

    private static final Comparator<ApiFieldError> BY_FIELD_THEN_MESSAGE =
            Comparator.comparing(ApiFieldError::field, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparing(ApiFieldError::message, Comparator.nullsLast(Comparator.naturalOrder()));

    // ------------------------------------------------------------- 400 VALIDATION_FAILED

    /** {@code @Valid @RequestBody} failures, including the cascaded {@code subjects[i].*} ones. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleBodyValidation(MethodArgumentNotValidException ex,
                                                         HttpServletRequest request) {
        List<ApiFieldError> fieldErrors = new ArrayList<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            // getField() already yields the indexed path the frontend keys its inputs by,
            // for example subjects[1].mseMarks.
            fieldErrors.add(new ApiFieldError(error.getField(), error.getDefaultMessage(),
                    error.getRejectedValue()));
        }
        for (ObjectError error : ex.getBindingResult().getGlobalErrors()) {
            fieldErrors.add(new ApiFieldError(error.getObjectName(), error.getDefaultMessage(), null));
        }
        return respond(HttpStatus.BAD_REQUEST, VALIDATION_FAILED, VALIDATION_FAILED_MESSAGE,
                request, fieldErrors);
    }

    // ------------------------------------------------------------- 400 INVALID_PARAMETER

    /**
     * Spring Framework 6.1 moved controller <em>parameter</em> validation - the {@code @Min} and
     * {@code @Max} on {@code page} and {@code size} - from {@code ConstraintViolationException} to
     * this exception. Both are handled, because which one is raised depends on how the controller
     * is proxied, and handling only the older type sends bad paging values to the 500 handler.
     */
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ApiError> handleParameterValidation(HandlerMethodValidationException ex,
                                                              HttpServletRequest request) {
        List<ApiFieldError> fieldErrors = new ArrayList<>();
        for (ParameterValidationResult result : ex.getAllValidationResults()) {
            String name = parameterName(result.getMethodParameter());
            Object rejected = result.getArgument();
            for (MessageSourceResolvable error : result.getResolvableErrors()) {
                fieldErrors.add(new ApiFieldError(name, error.getDefaultMessage(), rejected));
            }
        }
        return invalidParameter(fieldErrors, request);
    }

    /** The pre-6.1 form of the same failure - see {@link #handleParameterValidation}. */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiError> handleConstraintViolation(ConstraintViolationException ex,
                                                              HttpServletRequest request) {
        List<ApiFieldError> fieldErrors = new ArrayList<>();
        Set<ConstraintViolation<?>> violations = ex.getConstraintViolations();
        if (violations != null) {
            for (ConstraintViolation<?> violation : violations) {
                fieldErrors.add(new ApiFieldError(leafOf(violation.getPropertyPath()),
                        violation.getMessage(), violation.getInvalidValue()));
            }
        }
        return invalidParameter(fieldErrors, request);
    }

    /** A query parameter or path variable that could not be converted to its declared type. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                                       HttpServletRequest request) {
        String name = ex.getName();
        Object value = ex.getValue();
        String message = "Invalid value '" + value + "' for parameter '" + name + "'.";
        return invalidParameter(List.of(new ApiFieldError(name, message, value)), request);
    }

    /**
     * Cross-field rules raised by the service after bean validation, and any other rejected
     * argument. See {@link #SERVICE_FIELD_RULES}.
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiError> handleIllegalArgument(IllegalArgumentException ex,
                                                          HttpServletRequest request) {
        String message = ex.getMessage();
        String field = message == null ? null : SERVICE_FIELD_RULES.get(message);
        if (field != null) {
            return respond(HttpStatus.BAD_REQUEST, VALIDATION_FAILED, VALIDATION_FAILED_MESSAGE,
                    request, List.of(new ApiFieldError(field, message, null)));
        }
        log.debug("Rejected argument on {}: {}", path(request), message);
        return respond(HttpStatus.BAD_REQUEST, INVALID_PARAMETER,
                message == null ? INVALID_PARAMETER_MESSAGE : message, request, List.of());
    }

    // ------------------------------------------------------------- 400 MALFORMED_REQUEST

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadableBody(HttpMessageNotReadableException ex,
                                                         HttpServletRequest request) {
        // The parser message names Jackson classes and byte offsets: log it, never send it.
        log.debug("Unreadable request body on {}", path(request), ex);
        return respond(HttpStatus.BAD_REQUEST, MALFORMED_REQUEST, MALFORMED_REQUEST_MESSAGE,
                request, List.of());
    }

    // ------------------------------------------------------------- 404 RESULT_NOT_FOUND

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(ResourceNotFoundException ex,
                                                   HttpServletRequest request) {
        return respond(HttpStatus.NOT_FOUND, RESULT_NOT_FOUND, ex.getMessage(), request, List.of());
    }

    /**
     * An unmapped URL. Handled explicitly, ahead of the catch-all: without this, a mistyped path
     * comes back as a 500 and sends whoever is debugging into the wrong layer entirely.
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiError> handleNoEndpoint(NoResourceFoundException ex,
                                                     HttpServletRequest request) {
        log.debug("No handler for {} {}", ex.getHttpMethod(), path(request));
        return respond(HttpStatus.NOT_FOUND, RESULT_NOT_FOUND, NO_ENDPOINT_MESSAGE, request, List.of());
    }

    // ------------------------------------------------------------- 405 METHOD_NOT_ALLOWED

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiError> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex,
                                                             HttpServletRequest request) {
        String message = "HTTP method " + ex.getMethod() + " is not supported for this endpoint.";
        return respond(HttpStatus.METHOD_NOT_ALLOWED, METHOD_NOT_ALLOWED, message, request, List.of());
    }

    // ------------------------------------------------------------- 409 DUPLICATE_PRN

    @ExceptionHandler(DuplicatePrnException.class)
    public ResponseEntity<ApiError> handleDuplicatePrn(DuplicatePrnException ex,
                                                       HttpServletRequest request) {
        // The duplicate is echoed into fieldErrors on purpose, so the form highlights the PRN
        // input through the same client code path it uses for a 400.
        List<ApiFieldError> fieldErrors =
                List.of(new ApiFieldError(PRN_FIELD, ex.getMessage(), ex.getPrn()));
        return respond(HttpStatus.CONFLICT, DUPLICATE_PRN, ex.getMessage(), request, fieldErrors);
    }

    /** The unique index firing - the race the read-then-write check in the service cannot close. */
    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<ApiError> handleDuplicateKey(DuplicateKeyException ex,
                                                       HttpServletRequest request) {
        log.warn("Unique index rejected a write on {}", path(request), ex);
        String prn = duplicatePrnFrom(ex.getMessage());
        String message = prn == null
                ? DUPLICATE_PRN_FALLBACK_MESSAGE
                : "A result already exists for PRN " + prn + ".";
        List<ApiFieldError> fieldErrors = List.of(new ApiFieldError(PRN_FIELD, message, prn));
        return respond(HttpStatus.CONFLICT, DUPLICATE_PRN, message, request, fieldErrors);
    }

    // ------------------------------------------------------------- 500 INTERNAL_ERROR

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unhandled failure while serving {} {}", methodOf(request), path(request), ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, INTERNAL_ERROR, INTERNAL_ERROR_MESSAGE,
                request, List.of());
    }

    // ------------------------------------------------------------- helpers

    private ResponseEntity<ApiError> invalidParameter(List<ApiFieldError> fieldErrors,
                                                      HttpServletRequest request) {
        List<ApiFieldError> ordered = sorted(fieldErrors);
        // With a single bad parameter this is exactly the sentence the contract prescribes for it.
        String message = ordered.isEmpty() || ordered.get(0).message() == null
                ? INVALID_PARAMETER_MESSAGE
                : ordered.get(0).message();
        return respond(HttpStatus.BAD_REQUEST, INVALID_PARAMETER, message, request, ordered);
    }

    private ResponseEntity<ApiError> respond(HttpStatus status, String code, String message,
                                             HttpServletRequest request,
                                             List<ApiFieldError> fieldErrors) {
        ApiError body = new ApiError(
                // Truncated to milliseconds so every timestamp reads like the documented
                // 2026-08-29T09:14:22.481Z instead of a microsecond-precision clock reading.
                Instant.now().truncatedTo(ChronoUnit.MILLIS),
                status.value(),
                code,
                message == null ? INTERNAL_ERROR_MESSAGE : message,
                path(request),
                sorted(fieldErrors));
        return ResponseEntity.status(status).body(body);
    }

    private static List<ApiFieldError> sorted(List<ApiFieldError> fieldErrors) {
        if (fieldErrors == null || fieldErrors.isEmpty()) {
            return List.of();
        }
        return fieldErrors.stream().sorted(BY_FIELD_THEN_MESSAGE).toList();
    }

    private static String path(HttpServletRequest request) {
        String uri = request == null ? null : request.getRequestURI();
        return uri == null ? "" : uri;
    }

    private static String methodOf(HttpServletRequest request) {
        String method = request == null ? null : request.getMethod();
        return method == null ? "?" : method;
    }

    /**
     * The client-visible name of a rejected parameter. The declared Java name is only a fallback:
     * {@code @RequestParam("size") Integer pageSize} must still be reported as {@code size}.
     * Both attributes are read because the raw annotation does not resolve the alias between them.
     */
    private static String parameterName(MethodParameter parameter) {
        if (parameter == null) {
            return "request";
        }
        RequestParam requestParam = parameter.getParameterAnnotation(RequestParam.class);
        if (requestParam != null) {
            String declared = firstNonBlank(requestParam.name(), requestParam.value());
            if (declared != null) {
                return declared;
            }
        }
        PathVariable pathVariable = parameter.getParameterAnnotation(PathVariable.class);
        if (pathVariable != null) {
            String declared = firstNonBlank(pathVariable.name(), pathVariable.value());
            if (declared != null) {
                return declared;
            }
        }
        String name = parameter.getParameterName();
        return name == null ? "request" : name;
    }

    private static String firstNonBlank(String first, String second) {
        if (first != null && !first.isBlank()) {
            return first;
        }
        if (second != null && !second.isBlank()) {
            return second;
        }
        return null;
    }

    /** Turns listResults.size into size - the method name is noise to the client. */
    private static String leafOf(Path propertyPath) {
        String text = propertyPath == null ? "" : propertyPath.toString();
        int lastDot = text.lastIndexOf('.');
        return lastDot >= 0 ? text.substring(lastDot + 1) : text;
    }

    private static String duplicatePrnFrom(String driverMessage) {
        if (driverMessage == null) {
            return null;
        }
        Matcher matcher = DUPLICATE_KEY_PRN.matcher(driverMessage);
        return matcher.find() ? matcher.group(1) : null;
    }
}
