import StatusBadge from '../common/StatusBadge.jsx';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import { ANNOUNCE_DEBOUNCE_MS, PREVIEW_NOTE } from '../../lib/constants.js';
import { EM_DASH, formatMarks, formatPercentage, formatSgpa } from '../../lib/format.js';
import { SUBJECT_COUNT } from '../../lib/grading.js';

/**
 * The running totals under the marks form: a sticky bottom bar while the on-screen
 * keyboard is up, a sticky aside from 1024px.
 *
 * Stateless and fully controlled - the preview object is computed once by useResultForm
 * and simply displayed here. The only state is the debounce on the announcement.
 *
 * That announcement is why the debounce exists. A live region updated on every keystroke
 * turns a screen reader into a running commentary on half-typed numbers, so the settled
 * summary is spoken 700ms after typing stops, while the visible figures update
 * immediately for everyone else.
 *
 * Everything here is labelled provisional. The server recomputes each of these values on
 * save and its answer, not this one, is what the grade card prints.
 */
export function LiveSummary({ preview, className }) {
  const summary = preview ?? { scoredCount: 0 };
  const scored = summary.scoredCount ?? 0;
  const hasMarks = scored > 0;

  const marks = hasMarks ? formatMarks(summary.totalMarks, summary.maxMarks) : EM_DASH;
  const percentage = hasMarks ? formatPercentage(summary.percentage) : EM_DASH;
  const sgpa = hasMarks ? formatSgpa(summary.sgpa) : EM_DASH;

  const announcement = hasMarks
    ? `${scored} of ${SUBJECT_COUNT} subjects entered. Total ${marks}. Percentage ${percentage}. Provisional SGPA ${sgpa}. Result ${summary.resultStatus}.`
    : '';
  const spokenSummary = useDebouncedValue(announcement, ANNOUNCE_DEBOUNCE_MS);

  return (
    <section
      className={['live-summary', className].filter(Boolean).join(' ')}
      aria-label="Provisional summary"
    >
      <p className="live-summary__title">Provisional summary</p>

      <dl className="live-summary__grid">
        <div className="live-summary__item">
          <dt className="live-summary__label">Subjects entered</dt>
          <dd className="live-summary__value">{`${scored} / ${SUBJECT_COUNT}`}</dd>
        </div>
        <div className="live-summary__item">
          <dt className="live-summary__label">Total marks</dt>
          <dd className="live-summary__value">{marks}</dd>
        </div>
        <div className="live-summary__item">
          <dt className="live-summary__label">Percentage</dt>
          <dd className="live-summary__value">{percentage}</dd>
        </div>
        <div className="live-summary__item">
          <dt className="live-summary__label">SGPA</dt>
          <dd className="live-summary__value">{sgpa}</dd>
        </div>
        <div className="live-summary__item">
          <dt className="live-summary__label">Result</dt>
          <dd className="live-summary__value">
            {hasMarks ? <StatusBadge status={summary.resultStatus} /> : EM_DASH}
          </dd>
        </div>
      </dl>

      <p className="live-summary__note">{PREVIEW_NOTE}</p>

      {/* Mounted from the first render: a live region added to the DOM later is not
          reliably announced by the region it was added to. */}
      <p className="visually-hidden" aria-live="polite">
        {spokenSummary}
      </p>
    </section>
  );
}

export default LiveSummary;
