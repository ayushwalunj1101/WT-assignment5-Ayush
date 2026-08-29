import { api } from '../lib/apiClient.js';
import useApiResource from './useApiResource.js';

/**
 * Class statistics for the dashboard. The endpoint answers 200 with an all-zero shape
 * for an empty collection, so the caller renders a zero state, never an error.
 */
export function useStatistics() {
  return useApiResource((signal) => api.getStatistics({ signal }), []);
}

export default useStatistics;
