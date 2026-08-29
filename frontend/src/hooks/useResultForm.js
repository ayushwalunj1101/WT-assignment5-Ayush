import { useCallback, useMemo, useRef, useState } from 'react';

import { fieldId, fieldLabel, serverKeyToFormPath } from '../lib/format.js';
import { computePreview } from '../lib/grading.js';
import { fieldOrder, orderedErrorEntries, validateResultForm } from '../lib/validation.js';

/** Immutable set along a dotted path, e.g. subjects.2.mse. Arrays stay arrays. */
function setIn(target, parts, value) {
  const [head, ...rest] = parts;

  if (Array.isArray(target)) {
    const index = Number(head);
    const next = target.slice();
    next[index] = rest.length === 0 ? value : setIn(target[index] ?? {}, rest, value);
    return next;
  }

  if (rest.length === 0) {
    return { ...target, [head]: value };
  }
  return { ...target, [head]: setIn(target[head] ?? {}, rest, value) };
}

function without(source, key) {
  if (!(key in source)) {
    return source;
  }
  const next = { ...source };
  delete next[key];
  return next;
}

function subjectCountOf(values) {
  return Array.isArray(values?.subjects) ? values.subjects.length : 0;
}

/**
 * Every piece of state the marks form has.
 *
 * Marks are held as strings for their whole life in this hook. An empty box stays the
 * empty string rather than becoming 0 - blank means "not entered", not "scored nothing"
 * - and no parse result ever reaches an input's value, so NaN cannot appear in the DOM.
 * The conversion to integers happens once, in toPayload, on submit.
 *
 * Visibility rule: a message shows once its field has been blurred, once submit has
 * been attempted, or as soon as the server rejects that field.
 *
 * @param {object} initialValues seed values, i.e. the shape MarksEntryForm renders.
 *        Not re-read afterwards - a page that loads its record asynchronously should
 *        render the form only once the record is in hand, or call reset(nextValues).
 */
export function useResultForm(initialValues) {
  const initialRef = useRef(initialValues);
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});

  // Lets the imperative callbacks below read current values without depending on them.
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const clientErrors = useMemo(() => validateResultForm(values) ?? {}, [values]);

  /*
   * Client errors win over server errors on the same field: the client map is
   * recomputed from what is on screen right now, while a server error describes the
   * payload of an earlier submit. Server errors survive only where the client sees
   * nothing wrong - the duplicate PRN being the case that matters.
   */
  const errors = useMemo(
    () => ({ ...serverErrors, ...clientErrors }),
    [serverErrors, clientErrors],
  );

  const visibleErrors = useMemo(() => {
    const visible = {};
    Object.entries(errors).forEach(([path, message]) => {
      if (submitted || touched[path] || serverErrors[path]) {
        visible[path] = message;
      }
    });
    return visible;
  }, [errors, submitted, touched, serverErrors]);

  // DOM order, so the summary reads down the page and its first link lands on the
  // first offending input.
  const errorEntries = useMemo(
    () =>
      orderedErrorEntries(visibleErrors, subjectCountOf(values)).map(([path, message]) => ({
        path,
        id: fieldId(path),
        label: fieldLabel(path),
        message,
      })),
    [visibleErrors, values],
  );

  const preview = useMemo(() => computePreview(values.subjects), [values.subjects]);

  const setField = useCallback((path, value) => {
    setValues((current) => setIn(current, path.split('.'), value));
    // A server rejection was true of the value that was sent. Editing the field makes it
    // stale, so it is dropped rather than left contradicting the live client check.
    setServerErrors((current) => without(current, path));
  }, []);

  const touchField = useCallback((path) => {
    setTouched((current) => (current[path] ? current : { ...current, [path]: true }));
  }, []);

  const markAllTouched = useCallback(() => {
    const all = {};
    fieldOrder(subjectCountOf(valuesRef.current)).forEach((path) => {
      all[path] = true;
    });
    setTouched(all);
  }, []);

  /**
   * Validates the current values and flips the form into "submitted" so every message
   * becomes visible. Returns the verdict rather than setting a flag the caller then has
   * to read back on the next render.
   */
  const submitAttempt = useCallback(() => {
    setSubmitted(true);
    const found = validateResultForm(valuesRef.current) ?? {};
    return { valid: Object.keys(found).length === 0, errors: found };
  }, []);

  /**
   * Merges an ApiError's fieldErrors map into the form. Keys arrive in the backend's
   * bracketed notation (subjects[0].mseMarks) and are translated to form paths
   * (subjects.0.mse). Returns how many were mapped, so a caller can fall back to a
   * page-level callout when the failure was not field-specific.
   */
  const applyServerErrors = useCallback((error) => {
    const raw = error?.fieldErrors;
    if (!raw) {
      return 0;
    }

    const mapped = {};
    Object.entries(raw).forEach(([key, message]) => {
      mapped[serverKeyToFormPath(key) || key] = message;
    });

    const count = Object.keys(mapped).length;
    if (count > 0) {
      setServerErrors(mapped);
      setSubmitted(true);
    }
    return count;
  }, []);

  const clearServerErrors = useCallback(() => setServerErrors({}), []);

  const reset = useCallback((nextValues) => {
    const seed = nextValues ?? initialRef.current;
    initialRef.current = seed;
    setValues(seed);
    setTouched({});
    setSubmitted(false);
    setServerErrors({});
  }, []);

  const isValid = Object.keys(clientErrors).length === 0;
  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialRef.current),
    [values],
  );

  return {
    values,
    setValues,
    touched,
    submitted,
    clientErrors,
    serverErrors,
    errors,
    visibleErrors,
    errorEntries,
    errorCount: errorEntries.length,
    isValid,
    isDirty,
    preview,
    setField,
    touchField,
    markAllTouched,
    submitAttempt,
    applyServerErrors,
    clearServerErrors,
    reset,
  };
}

export default useResultForm;
