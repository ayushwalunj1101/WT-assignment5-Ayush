import { useMemo } from 'react';

import { api } from '../lib/apiClient.js';
import { DEFAULT_ORDER, DEFAULT_SORT, PAGE_SIZE } from '../lib/constants.js';
import useApiResource from './useApiResource.js';

/**
 * The register's list query. Every parameter comes from the URL, so back, forward and a
 * pasted link all reproduce the same view.
 *
 * keepPreviousData is on deliberately: paging or retyping the search must not blank the
 * table, which would make the whole page jump under the user's cursor.
 */
export function useResults(params = {}) {
  const {
    q = '',
    status = '',
    sort = DEFAULT_SORT,
    order = DEFAULT_ORDER,
    page = 0,
    size = PAGE_SIZE,
  } = params;

  // Blank q and status are dropped rather than sent empty: the backend treats a blank q
  // as absent anyway, and an empty status would fail its allow-list check.
  const query = useMemo(() => {
    const next = { sort, order, page, size };
    const trimmed = String(q).trim();
    if (trimmed) {
      next.q = trimmed;
    }
    if (status) {
      next.status = status;
    }
    return next;
  }, [q, status, sort, order, page, size]);

  return useApiResource((signal) => api.listResults(query, { signal }), [query], {
    keepPreviousData: true,
  });
}

export default useResults;
