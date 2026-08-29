import { fieldId } from '../../lib/format.js';

/** Prefixes every message so the state is legible without relying on the colour. */
const ALERT_GLYPH = '\u25B2';

/**
 * The one wrapper every control on this site goes through.
 *
 * It is a render prop rather than a wrapper around <input> because the five kinds of
 * control here (text, mono PRN, right-aligned marks, select, search) share their label,
 * hint, error and ARIA wiring but nothing else. The child receives the props that must
 * land on the control and stays free to be any element.
 *
 * Ids are deterministic - fieldId('subjects.0.mse') -> 'f-subjects-0-mse' - so
 * ErrorSummary can link to an input that has not registered itself anywhere.
 *
 * When an error replaces the hint the hint element stays in the DOM as visually-hidden
 * text: aria-describedby then still resolves both ids, and a screen-reader user hearing
 * "MSE marks must be between 0 and 30" also hears the format hint that would help them
 * fix it. Sighted users see one line, which is the line the design system reserves.
 */
export function Field({
  name,
  label,
  required = false,
  hint,
  error,
  warning,
  id: idOverride,
  className,
  describedBy,
  children,
}) {
  const id = idOverride ?? fieldId(name);
  const hintId = hint ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  const warningId = !error && warning ? `${id}-warning` : null;

  const describedByValue =
    [describedBy, hintId, warningId, errorId].filter(Boolean).join(' ') || undefined;

  const controlProps = {
    id,
    name,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedByValue,
  };
  if (required) {
    controlProps.required = true;
  }

  const message = error ?? warning ?? null;
  const messageId = errorId ?? warningId;
  // .field__warning carries only colour and weight, so it is paired with the shared
  // .field__message metrics that keep the reserved line exactly one line tall.
  const messageClass = error ? 'field__error' : 'field__message field__warning';

  return (
    <div className={['field', error ? 'field--error' : null, className].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required ? (
          <>
            <span className="field__required" aria-hidden="true">
              {' *'}
            </span>
            <span className="visually-hidden"> (required)</span>
          </>
        ) : null}
      </label>

      <div className="field__control">
        {typeof children === 'function' ? children(controlProps) : children}
      </div>

      {message ? (
        <>
          {hint ? (
            <span id={hintId} className="visually-hidden">
              {hint}
            </span>
          ) : null}
          <p id={messageId} className={messageClass}>
            <span aria-hidden="true">{`${ALERT_GLYPH} `}</span>
            {message}
          </p>
        </>
      ) : (
        <p id={hintId ?? undefined} className="field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}

export default Field;
