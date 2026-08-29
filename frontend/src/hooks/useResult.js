import { api } from '../lib/apiClient.js';
import useApiResource from './useApiResource.js';

/**
 * One result by its Mongo id. Disabled until an id exists so a route rendered without a
 * param never fires a request to /api/results/undefined.
 */
export function useResult(id) {
  return useApiResource((signal) => api.getResult(id, { signal }), [id], {
    enabled: Boolean(id),
  });
}

export default useResult;
