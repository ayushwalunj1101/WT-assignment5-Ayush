import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import AsyncBoundary from '../components/common/AsyncBoundary.jsx';
import Callout from '../components/common/Callout.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import ResultsSearch from '../components/results/ResultsSearch.jsx';
import ResultsTable from '../components/results/ResultsTable.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useResults from '../hooks/useResults.js';
import {
  APP_NAME,
  DEFAULT_ORDER,
  DEFAULT_SORT,
  MAX_PAGE_SIZE,
  MIN_PAGE_SIZE,
  ORDERS,
  PAGE_SIZE,
  RESULT_STATUSES,
  SEARCH_MAX_LENGTH,
  SORT_FIELDS,
} from '../lib/constants.js';
import { formatInteger, plural } from '../lib/format.js';

/**
 * A parameter equal to its default is dropped from the URL rather than written
 * out, so the address bar stays readable and the plain /results link and a
 * hand-built /results?sort=createdAt&order=desc are the same view.
 */
const PARAM_DEFAULTS = {
  q: '',
  status: '',
  sort: DEFAULT_SORT,
  order: DEFAULT_ORDER,
  page: '0',
  size: String(PAGE_SIZE),
};

/** Text columns read naturally A-Z first; scores and dates read best highest-first. */
const ASCENDING_FIRST = ['studentName', 'prn'];

/** An upper bound on `page` that keeps a hand-typed value from overflowing. */
const MAX_PAGE = 100000;

/**
 * The URL is user-editable text. Anything out of range is corrected here rather
 * than forwarded, so ?page=-3 shows the first page instead of the API's 400
 * INVALID_PARAMETER banner.
 */
function readInt(raw, fallback, min, max) {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(Math.max(parsed, min), max);
}

/**
 * The register.
 *
 * Every piece of view state - the search text, the status filter, the sort
 * column and direction, and the page - lives in the query string and nowhere
 * else. That is what makes a filtered register shareable, makes the back button
 * step through filters the way a user expects, and leaves this component with
 * no state of its own beyond a one-shot flash message.
 */
export function ResultsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const q = (searchParams.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH);
  const statusParam = (searchParams.get('status') ?? '').trim().toUpperCase();
  const status = RESULT_STATUSES.includes(statusParam) ? statusParam : '';
  const sortParam = (searchParams.get('sort') ?? '').trim();
  const sort = SORT_FIELDS.includes(sortParam) ? sortParam : DEFAULT_SORT;
  const orderParam = (searchParams.get('order') ?? '').trim().toLowerCase();
  const order = ORDERS.includes(orderParam) ? orderParam : DEFAULT_ORDER;
  const page = readInt(searchParams.get('page'), 0, 0, MAX_PAGE);
  const size = readInt(searchParams.get('size'), PAGE_SIZE, MIN_PAGE_SIZE, MAX_PAGE_SIZE);

  const hasFilters = Boolean(q.trim() || status);

  useDocumentTitle(`Results | ${APP_NAME}`);

  const results = useResults({ q, status, sort, order, page, size });

  /*
   * A delete on the grade card lands here carrying its confirmation in history
   * state. It is copied into component state and then stripped from the entry,
   * so a reload - or Back and Forward over this page - does not re-announce a
   * deletion that happened minutes ago.
   */
  const [flash, setFlash] = useState(() => location.state?.flash ?? '');

  useEffect(() => {
    const message = location.state?.flash;
    if (!message) {
      return;
    }
    setFlash(message);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location.pathname, location.search, location.state, navigate]);

  const updateParams = useCallback(
    (patch) => {
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        Object.entries(patch).forEach(([key, value]) => {
          const raw = value === null || value === undefined ? '' : String(value);
          if (raw === '' || raw === PARAM_DEFAULTS[key]) {
            next.delete(key);
          } else {
            next.set(key, raw);
          }
        });
        return next;
      });
    },
    [setSearchParams],
  );

  // Changing what is being looked for invalidates the page number: page 3 of a
  // new query is almost always empty, which reads as "no results" rather than
  // "you are on the wrong page".
  const handleQueryChange = useCallback(
    (value) => updateParams({ q: String(value ?? '').slice(0, SEARCH_MAX_LENGTH), page: 0 }),
    [updateParams],
  );

  const handleStatusChange = useCallback(
    (value) => updateParams({ status: value, page: 0 }),
    [updateParams],
  );

  const handleSort = useCallback(
    (field) => {
      if (!SORT_FIELDS.includes(field)) {
        return;
      }
      const nextOrder =
        field === sort
          ? (order === 'asc' ? 'desc' : 'asc')
          : (ASCENDING_FIRST.includes(field) ? 'asc' : 'desc');
      updateParams({ sort: field, order: nextOrder, page: 0 });
    },
    [order, sort, updateParams],
  );

  const goToPage = useCallback(
    (next) => updateParams({ page: Math.max(0, next) }),
    [updateParams],
  );

  const clearFilters = useCallback(
    () => updateParams({ q: '', status: '', page: 0 }),
    [updateParams],
  );

  const emptyState = hasFilters ? (
    <div className="panel">
      <EmptyState
        title="No matching results."
        description={
          q.trim()
            ? `Nothing on record matches "${q.trim()}". Try another PRN or name, or clear the filter.`
            : 'No result carries that outcome yet.'
        }
        action={
          <button type="button" className="btn btn--secondary" onClick={clearFilters}>
            Clear filters
          </button>
        }
      />
    </div>
  ) : (
    <div className="panel">
      <EmptyState
        title="No results on record."
        description="Enter marks for four subjects to generate a grade sheet."
        action={
          <Link className="btn btn--secondary" to="/results/new">
            Enter a result
          </Link>
        }
      />
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow="Register"
        title="Results"
        description="Every result on file. Search by PRN or student name, filter by outcome and sort any column - the whole view is held in the address bar, so a filtered register can be bookmarked or shared."
        actions={
          <Link className="btn btn--primary" to="/results/new">
            Enter a result
          </Link>
        }
      />

      {flash ? (
        <Callout tone="success" role="status">
          {flash}
        </Callout>
      ) : null}

      <ResultsSearch
        q={q}
        status={status}
        onQueryChange={handleQueryChange}
        onStatusChange={handleStatusChange}
        isBusy={results.isLoading}
      />

      <AsyncBoundary
        {...results}
        loadingLabel="Loading the register"
        errorTitle="The register could not be loaded"
        isEmpty={(data) => !data || data.totalElements === 0}
        empty={emptyState}
      >
        {(data) => {
          const first = data.page * data.size + 1;
          const last = data.page * data.size + data.content.length;
          const noun = plural(data.totalElements, 'result', 'results');

          return (
            <>
              <ResultsTable
                results={data.content}
                caption={
                  hasFilters
                    ? `${formatInteger(data.totalElements)} ${noun} matching the current filter.`
                    : `${formatInteger(data.totalElements)} ${noun} on record.`
                }
                sort={sort}
                order={order}
                onSort={handleSort}
                isBusy={results.isLoading}
              />

              <nav className="pagination" aria-label="Register pages">
                <p className="pagination__info">
                  {`Showing ${formatInteger(first)} to ${formatInteger(last)} of ${formatInteger(data.totalElements)} ${noun}`}
                  {data.totalPages > 1
                    ? `, page ${formatInteger(data.page + 1)} of ${formatInteger(data.totalPages)}`
                    : ''}
                  .
                </p>
                <div className="pagination__controls">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => goToPage(data.page - 1)}
                    disabled={data.first}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => goToPage(data.page + 1)}
                    disabled={data.last}
                  >
                    Next
                  </button>
                </div>
              </nav>
            </>
          );
        }}
      </AsyncBoundary>
    </>
  );
}

export default ResultsListPage;
