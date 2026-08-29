import { useMemo } from 'react';

import { api } from '../lib/apiClient.js';
import { FALLBACK_GRADE_SCALE } from '../lib/grading.js';
import useApiResource from './useApiResource.js';

/**
 * Grade scale for the legend, the input limits and the adopted-table disclaimer.
 *
 * The legend is part of the credential, not a decoration, so it has to render even with
 * the backend down: an in-flight or failed request resolves to grading.js's
 * FALLBACK_GRADE_SCALE, which is built from the same constants that drive the live
 * preview and therefore cannot drift from it. `isFallback` lets a caller say so.
 *
 * The server response is still what a *saved* grade card renders - this hook only feeds
 * the reference material around it.
 */
export function useGradeScale() {
  const { data, error, isLoading, reload } = useApiResource(
    (signal) => api.getGradeScale({ signal }),
    [],
  );

  const scale = useMemo(() => {
    if (data && Array.isArray(data.grades) && data.grades.length > 0) {
      return data;
    }
    return FALLBACK_GRADE_SCALE;
  }, [data]);

  return {
    scale,
    grades: scale.grades,
    isFallback: scale === FALLBACK_GRADE_SCALE,
    isLoading,
    error,
    reload,
  };
}

export default useGradeScale;
