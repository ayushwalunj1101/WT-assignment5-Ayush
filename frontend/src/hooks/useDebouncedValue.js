import { useEffect, useState } from 'react';

/**
 * Trailing-edge debounce. Used at 300ms for the register's search box (one request per
 * pause, not per keystroke) and at 700ms for the live preview's aria-live announcement
 * (one settled summary, not a running commentary).
 */
export function useDebouncedValue(value, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export default useDebouncedValue;
