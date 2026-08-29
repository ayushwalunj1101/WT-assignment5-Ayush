import { useCallback, useEffect, useRef, useState } from 'react';

export const RESOURCE_STATUS = {
  IDLE: 'idle',
  LOADING: 'loading',
  SUCCESS: 'success',
  ERROR: 'error',
};

/**
 * The one GET hook every read screen is built on.
 *
 * @param {(signal: AbortSignal) => Promise<unknown>} fetcher
 *        Called with an AbortSignal; pass it straight through to the api facade.
 * @param {Array} deps
 *        Refetch trigger. Must keep a stable length across renders, exactly like a
 *        useEffect dependency array.
 * @param {{ enabled?: boolean, keepPreviousData?: boolean, initialData?: unknown }} options
 *        `keepPreviousData` holds the last successful payload on screen while the next
 *        one loads, so paging and searching the register never collapse the table to a
 *        skeleton and back.
 *
 * @returns {{ status: string, data: unknown, error: Error|null, isLoading: boolean, reload: () => void }}
 *          `status` describes what to render; `isLoading` describes whether a request is
 *          in flight. With keepPreviousData both can be true at once - that is the
 *          "showing stale data, refreshing" state AsyncBoundary marks with aria-busy.
 */
export function useApiResource(fetcher, deps = [], options = {}) {
  const { enabled = true, keepPreviousData = false, initialData = null } = options;

  // Held in a ref so an inline arrow fetcher does not count as a change; `deps` alone
  // decides when to refetch.
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [state, setState] = useState({
    status: enabled ? RESOURCE_STATUS.LOADING : RESOURCE_STATUS.IDLE,
    data: initialData,
    error: null,
    isLoading: enabled,
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  const reload = useCallback(() => setReloadNonce((nonce) => nonce + 1), []);

  useEffect(() => {
    if (!enabled) {
      setState((current) => ({
        status: RESOURCE_STATUS.IDLE,
        data: keepPreviousData ? current.data : initialData,
        error: null,
        isLoading: false,
      }));
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    setState((current) => {
      const carried = keepPreviousData ? current.data : initialData;
      return {
        status: carried == null ? RESOURCE_STATUS.LOADING : RESOURCE_STATUS.SUCCESS,
        data: carried,
        error: null,
        isLoading: true,
      };
    });

    fetcherRef.current(controller.signal)
      .then((data) => {
        if (!active) {
          return;
        }
        setState({ status: RESOURCE_STATUS.SUCCESS, data, error: null, isLoading: false });
      })
      .catch((error) => {
        // An abort is this hook's own doing - unmount, a dependency change, or a reload
        // superseding the request. It is never something to show the user.
        if (!active || controller.signal.aborted || error?.name === 'AbortError') {
          return;
        }
        setState((current) => ({
          status: RESOURCE_STATUS.ERROR,
          data: keepPreviousData ? current.data : initialData,
          error,
          isLoading: false,
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadNonce, enabled, keepPreviousData]);

  return { ...state, reload };
}

export default useApiResource;
