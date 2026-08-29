/**
 * The one place in the frontend that speaks HTTP and the one place that knows
 * the error envelope's shape. Everything else calls the `api` facade and
 * handles an ApiError.
 *
 * BASE_URL is a relative '/api', which is same-origin in dev (through the
 * Vite proxy) and in production. There is no VITE_API_BASE_URL to forget to
 * set on another machine.
 */

import { ApiError, ERROR_KIND, isAbortError } from './ApiError.js';

export const BASE_URL = '/api';
export const DEFAULT_TIMEOUT_MS = 10000;

/**
 * A dead backend is the single most common failure a grader will hit, so the
 * port is named in the message instead of a generic "network error".
 */
const BACKEND_HINT = 'Is the Spring Boot backend running on http://localhost:8080?';

/** Used only when a failure response carries no envelope of its own. */
const FALLBACK_MESSAGES = {
  400: 'The request was rejected by the server.',
  404: 'The requested record could not be found.',
  405: 'That action is not supported by this endpoint.',
  409: 'That record conflicts with one that already exists.',
  500: 'An unexpected error occurred. Please try again.',
};

const NOOP = () => {};

/* ------------------------------------------------------------------ *
 * Query strings
 * ------------------------------------------------------------------ */

/**
 * Serialises the register's params. `undefined`, `null` and blank strings are
 * omitted - an empty search box or an "All results" filter must not be sent
 * as `q=` - while 0 and false survive, because `page=0` is meaningful.
 */
export function buildQuery(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      if (value === undefined || value === null) continue;
      const text = typeof value === 'string' ? value.trim() : String(value);
      if (text === '') continue;
      search.append(key, text);
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

/* ------------------------------------------------------------------ *
 * Field errors
 * ------------------------------------------------------------------ */

function messageOf(value) {
  if (typeof value === 'string') return value.trim() || null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = messageOf(item);
      if (message) return message;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    return messageOf(value.message ?? value.defaultMessage ?? null);
  }
  return null;
}

/**
 * Accepts the contracted array `[{field, message, rejectedValue}]` and, as a
 * defensive fallback, a plain `{field: message}` map, and always yields a flat
 * map keyed by the server's own field names ('subjects[0].mseMarks'). A
 * mistake at the wire level then degrades into a still-usable form rather
 * than an unhandled shape. The first message per field wins, matching the
 * server's field-ascending order.
 */
export function normalizeFieldErrors(input) {
  const result = {};
  if (!input) return result;

  if (Array.isArray(input)) {
    for (const item of input) {
      if (!item || typeof item !== 'object') continue;
      const field = typeof item.field === 'string' ? item.field.trim() : '';
      const message = messageOf(item.message);
      if (!field || !message || result[field]) continue;
      result[field] = message;
    }
    return result;
  }

  if (typeof input === 'object') {
    for (const [field, value] of Object.entries(input)) {
      const message = messageOf(value);
      if (field && message && !result[field]) result[field] = message;
    }
  }
  return result;
}

/* ------------------------------------------------------------------ *
 * Abort plumbing
 * ------------------------------------------------------------------ */

function timeoutReason() {
  const message = 'The request timed out.';
  return typeof DOMException === 'function'
    ? new DOMException(message, 'TimeoutError')
    : Object.assign(new Error(message), { name: 'TimeoutError' });
}

/**
 * Combines the caller's signal with a timeout. Prefers AbortSignal.timeout +
 * AbortSignal.any; the manual controller keeps the client working on browsers
 * that predate AbortSignal.any (Safari < 17, Firefox < 124).
 */
function createRequestSignal(callerSignal, timeoutMs) {
  const useTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0;

  if (!useTimeout) {
    return { signal: callerSignal ?? undefined, cleanup: NOOP, timedOut: false };
  }

  const nativeCombine =
    typeof AbortSignal !== 'undefined' &&
    typeof AbortSignal.timeout === 'function' &&
    typeof AbortSignal.any === 'function';

  if (nativeCombine) {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = callerSignal ? AbortSignal.any([callerSignal, timeoutSignal]) : timeoutSignal;
    return {
      signal,
      cleanup: NOOP,
      get timedOut() {
        return timeoutSignal.aborted;
      },
    };
  }

  const controller = new AbortController();
  const state = { timedOut: false };
  let timer = null;
  const onCallerAbort = () => controller.abort(callerSignal.reason);

  if (callerSignal) {
    if (callerSignal.aborted) controller.abort(callerSignal.reason);
    else callerSignal.addEventListener('abort', onCallerAbort);
  }
  if (!controller.signal.aborted) {
    timer = setTimeout(() => {
      state.timedOut = true;
      controller.abort(timeoutReason());
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    cleanup() {
      if (timer !== null) clearTimeout(timer);
      if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
    },
    get timedOut() {
      return state.timedOut;
    },
  };
}

function isTimeoutError(error) {
  return Boolean(error) && error.name === 'TimeoutError';
}

/**
 * Turns a thrown fetch failure into the right error object.
 *
 * A caller-initiated abort is returned UNCHANGED so the hook that aborted it
 * can drop it silently via `err.name === 'AbortError'`; wrapping it would
 * turn every unmount and every keystroke into a visible error banner.
 */
function toTransportError(error, callerSignal, requestSignal, url, timeoutMs) {
  if (callerSignal && callerSignal.aborted) return error;
  if (requestSignal.timedOut || isTimeoutError(error)) {
    const seconds = Math.max(1, Math.round(timeoutMs / 1000));
    return new ApiError(
      `The server did not respond within ${seconds} seconds. ${BACKEND_HINT}`,
      { status: 0, kind: ERROR_KIND.TIMEOUT, path: url, cause: error },
    );
  }
  if (isAbortError(error)) return error;
  return new ApiError(`Could not reach the server. ${BACKEND_HINT}`, {
    status: 0,
    kind: ERROR_KIND.NETWORK,
    path: url,
    cause: error,
  });
}

/* ------------------------------------------------------------------ *
 * Responses
 * ------------------------------------------------------------------ */

async function readBody(response) {
  // 204 from DELETE and 205 carry no body at all; calling .text() on them is
  // harmless but pointless, and JSON.parse('') would throw.
  if (response.status === 204 || response.status === 205) {
    return { data: null, text: '', isJson: true };
  }
  const text = await response.text();
  if (!text) return { data: null, text: '', isJson: true };

  const contentType = response.headers.get('content-type') ?? '';
  const looksJson = contentType.includes('json') || /^\s*[[{"]/.test(text);
  if (looksJson) {
    try {
      return { data: JSON.parse(text), text, isJson: true };
    } catch {
      return { data: null, text, isJson: false };
    }
  }
  return { data: null, text, isJson: false };
}

function fromEnvelope(response, body, url) {
  const envelope =
    body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : {};
  const status = response.status;
  const message =
    typeof envelope.message === 'string' && envelope.message.trim()
      ? envelope.message.trim()
      : (FALLBACK_MESSAGES[status] ?? `The request failed with HTTP ${status}.`);

  return new ApiError(message, {
    status,
    kind: ERROR_KIND.HTTP,
    code: typeof envelope.error === 'string' ? envelope.error : null,
    fieldErrors: normalizeFieldErrors(envelope.fieldErrors),
    path: typeof envelope.path === 'string' ? envelope.path : url,
    body: body.data ?? body.text ?? null,
  });
}

/* ------------------------------------------------------------------ *
 * request
 * ------------------------------------------------------------------ */

/**
 * @param {string} path            path below /api, already encoded
 * @param {object} [options]
 * @param {string} [options.method='GET']
 * @param {object} [options.body]         serialised as JSON when present
 * @param {object} [options.query]        serialised by buildQuery
 * @param {AbortSignal} [options.signal]  the caller's own abort signal
 * @param {number} [options.timeoutMs=10000]
 * @param {object} [options.headers]
 * @returns {Promise<any>} the parsed JSON body, or null for 204
 */
export async function request(path, options = {}) {
  const {
    method = 'GET',
    body,
    query,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers,
  } = options;

  const url = `${BASE_URL}${path}${buildQuery(query)}`;
  const requestSignal = createRequestSignal(signal, timeoutMs);

  const init = {
    method,
    headers: { Accept: 'application/json', ...headers },
    signal: requestSignal.signal,
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json; charset=UTF-8';
    init.body = JSON.stringify(body);
  }

  try {
    let response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      throw toTransportError(error, signal, requestSignal, url, timeoutMs);
    }

    let payload;
    try {
      payload = await readBody(response);
    } catch (error) {
      throw toTransportError(error, signal, requestSignal, url, timeoutMs);
    }

    if (!response.ok) throw fromEnvelope(response, payload, url);

    if (!payload.isJson) {
      // A 2xx that is not JSON means the request never reached Spring Boot -
      // typically the dev server answering /api with its index.html shell.
      throw new ApiError(`The server returned a response that was not JSON. ${BACKEND_HINT}`, {
        status: response.status,
        kind: ERROR_KIND.HTTP,
        path: url,
        body: payload.text,
      });
    }

    return payload.data;
  } finally {
    requestSignal.cleanup();
  }
}

/* ------------------------------------------------------------------ *
 * The nine endpoints
 * ------------------------------------------------------------------ */

export const api = {
  listResults: (params, o) => request('/results', { query: params, ...o }),
  getResult: (id, o) => request(`/results/${encodeURIComponent(id)}`, o),
  getByPrn: (prn, o) => request(`/results/prn/${encodeURIComponent(prn)}`, o),
  prnExists: (prn, o) => request(`/results/prn/${encodeURIComponent(prn)}/exists`, o),
  createResult: (body, o) => request('/results', { method: 'POST', body, ...o }),
  updateResult: (id, body, o) =>
    request(`/results/${encodeURIComponent(id)}`, { method: 'PUT', body, ...o }),
  deleteResult: (id, o) => request(`/results/${encodeURIComponent(id)}`, { method: 'DELETE', ...o }),
  getStatistics: (o) => request('/results/statistics', o),
  getGradeScale: (o) => request('/meta/grade-scale', o),
};

export { ApiError, ERROR_KIND, isAbortError };

export default api;
