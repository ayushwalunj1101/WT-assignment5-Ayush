import { Link, useSearchParams } from 'react-router-dom';

import StatusBadge from '../common/StatusBadge.jsx';
import { DEFAULT_ORDER, DEFAULT_SORT } from '../../lib/constants.js';
import {
  EM_DASH,
  formatDate,
  formatMarks,
  formatPercentage,
  formatSgpa,
  plural,
} from '../../lib/format.js';

/**
 * The six fields the backend will sort by, and the direction each one should open in.
 * A name reads best from A, a score reads best from the top. Anything outside this map
 * is not a sortable column, because the server answers 400 for anything else.
 */
const SORTABLE = {
  prn: 'asc',
  studentName: 'asc',
  totalMarksObtained: 'desc',
  percentage: 'desc',
  sgpa: 'desc',
};

/** Accepts the rows, or the whole paged response, whichever the page has to hand. */
function toRows(results) {
  if (Array.isArray(results)) {
    return results;
  }
  if (Array.isArray(results?.content)) {
    return results.content;
  }
  return [];
}

/**
 * The register: a real table with a caption, column headers and the PRN as each row
 * header. It is the secondary, administrative view, so unlike the grade card it is
 * allowed to scroll sideways and to drop columns below 640px - Reg. No., Student, SGPA
 * and Result always survive, and nothing is lost, because the grade card behind the PRN
 * link carries every hidden field.
 *
 * The scroll wrapper carries role="region" and tabIndex={0} unconditionally: a redundant
 * tab stop on a wide screen is not a WCAG failure, an unreachable scroll container is.
 *
 * Sorting is URL state. With no onSort prop the header buttons write sort and order into
 * the query string themselves, so the sorted view is bookmarkable and the back button
 * undoes it; a page that already owns those params can pass sort, order and onSort and
 * keep the single source of truth on its own side.
 */
export function ResultsTable({
  results,
  caption,
  total,
  sortable = true,
  sort,
  order,
  onSort,
  compact = false,
  id = 'results-table',
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rows = toRows(results);

  if (rows.length === 0) {
    return null;
  }

  const activeSort = sort ?? searchParams.get('sort') ?? DEFAULT_SORT;
  const activeOrder = String(order ?? searchParams.get('order') ?? DEFAULT_ORDER).toLowerCase();

  const captionId = `${id}-caption`;
  const captionText =
    caption ??
    (typeof total === 'number' && total !== rows.length
      ? `Showing ${rows.length} of ${total} ${plural(total, 'result', 'results')}.`
      : `${rows.length} ${plural(rows.length, 'result', 'results')} on record.`);

  const handleSort = (field) => {
    const nextOrder =
      field === activeSort ? (activeOrder === 'asc' ? 'desc' : 'asc') : SORTABLE[field];

    if (typeof onSort === 'function') {
      onSort(field, nextOrder);
      return;
    }

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('sort', field);
        next.set('order', nextOrder);
        // A re-sort invalidates the page number: page 3 of the old order means nothing.
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const headerProps = (field) => {
    if (!sortable || !SORTABLE[field]) {
      return {};
    }
    return {
      'aria-sort':
        field === activeSort ? (activeOrder === 'asc' ? 'ascending' : 'descending') : 'none',
    };
  };

  const headerLabel = (field, label) => {
    if (!sortable || !SORTABLE[field]) {
      return label;
    }
    const direction = field === activeSort && activeOrder === 'asc' ? 'descending' : 'ascending';
    return (
      <button type="button" className="th-sort" onClick={() => handleSort(field)}>
        {label}
        <span className="visually-hidden">{`, sort ${direction}`}</span>
      </button>
    );
  };

  return (
    <div className="table-scroll" role="region" tabIndex={0} aria-labelledby={captionId}>
      <table
        className={['results-table', compact ? 'results-table--compact' : null]
          .filter(Boolean)
          .join(' ')}
      >
        <caption id={captionId}>{captionText}</caption>
        <thead>
          <tr>
            <th scope="col" className="col-prn" {...headerProps('prn')}>
              {headerLabel('prn', 'PRN')}
            </th>
            <th scope="col" className="col-student" {...headerProps('studentName')}>
              {headerLabel('studentName', 'Student')}
            </th>
            <th scope="col" className="col-programme">
              Programme
            </th>
            <th scope="col" className="col-semester">
              Semester
            </th>
            <th scope="col" className="col-marks" {...headerProps('totalMarksObtained')}>
              {headerLabel('totalMarksObtained', 'Marks')}
            </th>
            <th scope="col" className="col-percentage" {...headerProps('percentage')}>
              {headerLabel('percentage', 'Percentage')}
            </th>
            <th scope="col" className="col-sgpa" {...headerProps('sgpa')}>
              {headerLabel('sgpa', 'SGPA')}
            </th>
            <th scope="col" className="col-result">
              Result
            </th>
            <th scope="col" className="col-updated">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id ?? row.prn}>
              <th scope="row" className="col-prn">
                <Link to={`/results/${row.id}`}>{row.prn}</Link>
              </th>
              <td className="col-student">{row.studentName}</td>
              <td className="col-programme">{row.programme ?? EM_DASH}</td>
              <td className="col-semester num">{row.semester ?? EM_DASH}</td>
              <td className="col-marks num">{formatMarks(row.totalMarksObtained, row.maxMarks)}</td>
              <td className="col-percentage num">{formatPercentage(row.percentage)}</td>
              <td className="col-sgpa num">{formatSgpa(row.sgpa)}</td>
              <td className="col-result">
                <StatusBadge status={row.resultStatus} />
              </td>
              <td className="col-updated num">{formatDate(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ResultsTable;
