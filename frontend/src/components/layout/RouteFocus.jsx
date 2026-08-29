import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Restores the two things a full page load gives for free and a SPA navigation does not:
 * keyboard focus at the top of the new document, and an announcement of what the new
 * document is. The initial render is skipped - the browser has already done both.
 */
export function RouteFocus() {
  const { pathname } = useLocation();
  const [announcement, setAnnouncement] = useState('');
  const isInitialRender = useRef(true);

  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return undefined;
    }

    const main = document.getElementById('main');
    if (main) {
      main.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);

    /*
     * The incoming page sets document.title from its own useDocumentTitle effect, which
     * React flushes in the same pass as this one. A macrotask therefore reads the title
     * of the page that just rendered rather than the one being left behind.
     */
    const timer = window.setTimeout(() => setAnnouncement(document.title), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return (
    <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
      {announcement}
    </div>
  );
}

export default RouteFocus;
