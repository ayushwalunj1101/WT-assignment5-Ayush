import { RESOURCE_STATUS } from '../../hooks/useApiResource.js';
import Callout from './Callout.jsx';
import LoadingBlock from './LoadingBlock.jsx';

/**
 * Turns a useApiResource state into markup once, so no page repeats the four-way
 * loading / error / empty / ready branch by hand.
 *
 * Pass the hook return value as `resource`, or the individual fields. A failure with
 * nothing on screen replaces the region with a retry callout; a failure that arrives on
 * top of data held by keepPreviousData is shown above that data instead of destroying
 * it. A 404 is deliberately not handled here - a missing record is a different view,
 * which is the page decision, not a banner.
 *
 *   <AsyncBoundary resource={results} isEmpty={(page) => page.content.length === 0}
 *                  empty={<EmptyState />}>
 *     {(page) => <ResultsTable results={page.content} />}
 *   </AsyncBoundary>
 */
export function AsyncBoundary({
  resource,
  status,
  data,
  error,
  isLoading,
  reload,
  children,
  empty = null,
  isEmpty,
  loadingLabel,
  loadingRows = 3,
  errorTitle = 'Could not load this data',
  className,
}) {
  const state = resource ?? { status, data, error, isLoading, reload };
  const value = state.data;
  const hasData = value !== null && value !== undefined;

  const retryButton = state.reload ? (
    <button type="button" className="btn btn--secondary btn--sm" onClick={state.reload}>
      Try again
    </button>
  ) : null;

  const errorCallout = state.error ? (
    <Callout tone="error" title={errorTitle} actions={retryButton}>
      <p>{state.error.message ?? 'The request could not be completed.'}</p>
    </Callout>
  ) : null;

  if (!hasData) {
    if (state.error) {
      return errorCallout;
    }
    if (state.status === RESOURCE_STATUS.IDLE && !state.isLoading) {
      return null;
    }
    return <LoadingBlock label={loadingLabel} rows={loadingRows} className={className} />;
  }

  const showEmpty = typeof isEmpty === 'function' ? isEmpty(value) : false;
  const body = showEmpty ? empty : typeof children === 'function' ? children(value) : children;

  /*
   * The wrapper is unconditional. Mounting one only while a refetch is in flight would
   * remount the entire subtree every time a request starts, which is exactly the flicker
   * keepPreviousData exists to prevent.
   */
  return (
    <div className={className} aria-busy={state.isLoading ? 'true' : undefined}>
      {errorCallout}
      {body}
    </div>
  );
}

export default AsyncBoundary;
