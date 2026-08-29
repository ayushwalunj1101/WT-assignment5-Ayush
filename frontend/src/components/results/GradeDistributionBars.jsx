import { formatInteger, plural } from '../../lib/format.js';

/** Accepts the eight-entry array, or the whole statistics payload. */
function toRows(distribution) {
  if (Array.isArray(distribution)) {
    return distribution;
  }
  if (Array.isArray(distribution?.gradeDistribution)) {
    return distribution.gradeDistribution;
  }
  return [];
}

/**
 * The only chart in the application: eight labelled rows of subject-level grade counts.
 *
 * Bars are sized against the tallest count rather than the total, so the shape of the
 * cohort is visible even when one grade dominates. The server always returns all eight
 * grades in a fixed order, zero counts included, which is what keeps this axis from
 * shifting between two refreshes of the same dashboard.
 *
 * No SVG and no chart library. The bar is a div whose width is a CSS calc over an inline
 * custom property; the count beside it is real text, so the reading does not depend on
 * seeing the bar at all - which is also why the FF row can afford to be the one row in a
 * different colour.
 */
export function GradeDistributionBars({ distribution, label = 'Grade distribution', className }) {
  const rows = toRows(distribution);
  if (rows.length === 0) {
    return null;
  }

  const highest = rows.reduce((max, row) => Math.max(max, row.count ?? 0), 0);
  const scale = highest > 0 ? highest : 1;

  return (
    <ul className={['grade-distribution', className].filter(Boolean).join(' ')} aria-label={label}>
      {rows.map((row) => {
        const count = row.count ?? 0;
        const isFail = row.grade === 'FF';
        return (
          <li
            key={row.grade}
            className={[
              'grade-distribution__row',
              isFail ? 'grade-distribution__row--fail' : null,
            ]
              .filter(Boolean)
              .join(' ')}
            data-grade={row.grade}
          >
            <span className="grade-distribution__label">{row.grade}</span>
            <span className="grade-distribution__track" aria-hidden="true">
              <span
                className="grade-distribution__bar"
                style={{ '--pct': Math.round((count / scale) * 100) }}
              />
            </span>
            <span className="grade-distribution__count">
              {formatInteger(count)}
              <span className="visually-hidden">{` ${plural(count, 'subject', 'subjects')}`}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default GradeDistributionBars;
