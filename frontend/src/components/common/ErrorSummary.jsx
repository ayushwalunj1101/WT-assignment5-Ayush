import { forwardRef } from 'react';

import { fieldId, fieldLabel, plural } from '../../lib/format.js';

/**
 * Accepts either the shape useResultForm already produces or a raw { path: message }
 * map, so a caller that has only an error object still gets a working summary.
 */
function toEntries(source) {
  if (!source) {
    return [];
  }
  if (Array.isArray(source)) {
    return source
      .filter((entry) => entry && entry.message)
      .map((entry) => ({
        path: entry.path ?? entry.field ?? '',
        id: entry.id ?? fieldId(entry.path ?? entry.field ?? ''),
        label: entry.label ?? fieldLabel(entry.path ?? entry.field ?? ''),
        message: entry.message,
      }));
  }
  return Object.entries(source)
    .filter(([, message]) => Boolean(message))
    .map(([path, message]) => ({ path, id: fieldId(path), label: fieldLabel(path), message }));
}

/**
 * The focus target after a failed submit.
 *
 * tabIndex={-1} makes it programmatically focusable without adding a tab stop, and the
 * form moves focus here inside requestAnimationFrame so the announcement lands after the
 * re-render. Each link points at the deterministic id of the offending control; the
 * click handler focuses it directly rather than trusting every browser to move focus on
 * a same-page hash.
 */
export const ErrorSummary = forwardRef(function ErrorSummary(
  { entries, errors, id = 'error-summary', className },
  ref,
) {
  const items = toEntries(entries ?? errors);
  if (items.length === 0) {
    return null;
  }

  const titleId = `${id}-title`;

  const focusField = (event, targetId) => {
    const target = document.getElementById(targetId);
    if (!target) {
      return;
    }
    event.preventDefault();
    target.focus();
    target.scrollIntoView({ block: 'center' });
  };

  return (
    <div
      id={id}
      ref={ref}
      className={['error-summary', className].filter(Boolean).join(' ')}
      tabIndex={-1}
      role="alert"
      aria-labelledby={titleId}
    >
      <p id={titleId} className="error-summary__title">
        {`${items.length} ${plural(items.length, 'problem', 'problems')} with this form`}
      </p>
      <ul className="error-summary__list">
        {items.map((item) => (
          <li key={item.path || item.id}>
            <a href={`#${item.id}`} onClick={(event) => focusField(event, item.id)}>
              {`${item.label}: ${item.message}`}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
});

export default ErrorSummary;
