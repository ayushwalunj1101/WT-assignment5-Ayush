/**
 * First focusable element in the document. Offscreen until focused (see base.css),
 * it targets <main id="main" tabIndex={-1}> in AppLayout - without that tabIndex the
 * jump silently lands nowhere in Chrome and Safari.
 */
export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      Skip to main content
    </a>
  );
}

export default SkipLink;
