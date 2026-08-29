/**
 * The single error type every API failure arrives as.
 *
 * Its getters exist so pages never inspect status codes inline: the three
 * destinations an error can have - the form's field map, a page-level retry
 * callout, or the not-found view - are chosen from the error's own shape.
 *
 * A caller-initiated abort is NOT an ApiError. apiClient rethrows the
 * original AbortError untouched so hooks can drop it via err.name.
 */

export const ERROR_KIND = Object.freeze({
  /** The server answered, and the answer was a failure status. */
  HTTP: 'HTTP',
  /** fetch itself failed: no server, DNS, CORS, the machine is offline. */
  NETWORK: 'NETWORK',
  /** Nothing came back before the client gave up waiting. */
  TIMEOUT: 'TIMEOUT',
});

export class ApiError extends Error {
  constructor(message, options = {}) {
    const { status = 0, kind = ERROR_KIND.HTTP, code = null, fieldErrors = {}, path = null, body = null, cause } = options;
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
    this.code = code;
    /** Flat { 'subjects[0].mseMarks': 'MSE marks must be...' } - server key space. */
    this.fieldErrors = fieldErrors ?? {};
    this.path = path;
    /** The parsed response body, kept for diagnostics; never rendered raw. */
    this.body = body;
    if (cause !== undefined) this.cause = cause;
    if (typeof Error.captureStackTrace === 'function') {
      Error.captureStackTrace(this, ApiError);
    }
  }

  /** 400 from Bean Validation or a service field rule - the form owns it. */
  get isValidation() {
    return this.code === 'VALIDATION_FAILED' || (this.status === 400 && this.hasFieldErrors);
  }

  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0;
  }

  get isNotFound() {
    return this.status === 404 || this.code === 'RESULT_NOT_FOUND';
  }

  get isDuplicate() {
    return this.code === 'DUPLICATE_PRN' || this.status === 409;
  }

  /** The backend could not be reached at all: retry, do not blame the form. */
  get isOffline() {
    return this.kind === ERROR_KIND.NETWORK || this.kind === ERROR_KIND.TIMEOUT;
  }

  get isServerError() {
    return this.status >= 500;
  }

  /** True when the whole page should show a retry callout rather than a field hint. */
  get isRetryable() {
    return this.isOffline || this.isServerError;
  }

  /** The message for one server field key, or undefined. */
  fieldError(field) {
    return this.fieldErrors[field];
  }

  toString() {
    return `ApiError[${this.kind}${this.status ? ` ${this.status}` : ''}${this.code ? ` ${this.code}` : ''}]: ${this.message}`;
  }
}

/** True for an abort the caller asked for - unmount, or a superseded request. */
export function isAbortError(error) {
  return Boolean(error) && error.name === 'AbortError';
}

export default ApiError;
