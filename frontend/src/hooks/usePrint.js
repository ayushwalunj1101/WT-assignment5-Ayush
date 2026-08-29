import { useCallback, useEffect, useRef } from 'react';

/** Characters Windows and macOS both refuse in a filename. */
const ILLEGAL_FILENAME_CHARS = /[\/:*?"<>|]+/g;

function sanitiseFilename(value) {
  return String(value ?? '')
    .replace(ILLEGAL_FILENAME_CHARS, '-')
    .trim();
}

/**
 * Prints the current document, temporarily retitling it so "Save as PDF" defaults to
 * something like 122B1F0034_Semester-5_GradeSheet.pdf instead of the page heading.
 *
 * Returns the print callback.
 */
export function usePrint(filename) {
  const filenameRef = useRef(filename);
  const previousTitleRef = useRef(null);
  const timerRef = useRef(0);

  useEffect(() => {
    filenameRef.current = filename;
  }, [filename]);

  const restoreTitle = useCallback(() => {
    window.clearTimeout(timerRef.current);
    if (previousTitleRef.current !== null) {
      document.title = previousTitleRef.current;
      previousTitleRef.current = null;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('afterprint', restoreTitle);
    return () => {
      window.removeEventListener('afterprint', restoreTitle);
      restoreTitle();
    };
  }, [restoreTitle]);

  return useCallback(() => {
    const name = sanitiseFilename(filenameRef.current);
    if (name) {
      previousTitleRef.current = document.title;
      document.title = name;
    }

    // Safari fires 'afterprint' unreliably, so a timer restores the title regardless.
    // window.print() blocks until the dialog closes, so this rarely gets the chance.
    timerRef.current = window.setTimeout(restoreTitle, 1500);
    window.print();
  }, [restoreTitle]);
}

export default usePrint;
