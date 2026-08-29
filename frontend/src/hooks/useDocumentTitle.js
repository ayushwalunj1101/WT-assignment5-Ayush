import { useEffect } from 'react';

/**
 * Sets document.title for the mounted page. RouteFocus reads it back to announce SPA
 * navigation, and the browser's "Save as PDF" dialog uses it as the default filename -
 * which is why usePrint temporarily replaces it with the grade-sheet name.
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) {
      return undefined;
    }
    const previousTitle = document.title;
    document.title = title;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);
}

export default useDocumentTitle;
