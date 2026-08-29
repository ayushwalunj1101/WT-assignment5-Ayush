import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { APP_NAME } from '../lib/constants.js';

/**
 * The layout route's errorElement - the last thing standing between a render
 * crash and a blank white page in front of an examiner.
 *
 * It imports no shared component on purpose. This element renders precisely
 * when something in the tree threw, and one of the shared components is a
 * plausible culprit; rendering the design system's classes by hand keeps the
 * recovery page independent of whatever broke. It also replaces AppLayout
 * entirely, which is why it carries its own <main> and container.
 */
export function RouteErrorPage() {
  const error = useRouteError();

  useDocumentTitle(`Something went wrong | ${APP_NAME}`);

  let heading = 'Something went wrong';
  let detail =
    'An unexpected error stopped this page from rendering. Nothing on the server has been changed.';

  if (isRouteErrorResponse(error)) {
    heading = `${error.status} ${error.statusText || 'Error'}`.trim();
    if (typeof error.data === 'string' && error.data.trim()) {
      detail = error.data;
    }
  } else if (error && typeof error.message === 'string' && error.message.trim()) {
    detail = error.message;
  }

  return (
    <main id="main" className="container" tabIndex={-1}>
      <header className="page-header">
        <div className="page-header__inner">
          <div className="page-header__text">
            <span className="page-header__eyebrow">Application error</span>
            <h1 className="page-header__title">{heading}</h1>
            <p className="page-header__description">
              The portal could not render this screen. Records already saved are
              unaffected - reloading almost always clears it.
            </p>
          </div>
        </div>
      </header>

      <div className="stack">
        <div className="callout callout--error" role="alert">
          <p className="callout__title">What happened</p>
          <div className="callout__body">{detail}</div>
        </div>

        <div className="btn-group">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => window.location.reload()}
          >
            Reload the page
          </button>
          {/*
            A plain anchor, not a <Link>: a client-side navigation would re-mount
            the same broken tree, while a document load rebuilds it from nothing.
          */}
          <a className="btn btn--secondary" href="/">
            Go to the dashboard
          </a>
        </div>

        {import.meta.env.DEV && error && error.stack ? (
          <details>
            <summary>Developer detail</summary>
            <pre style={{ whiteSpace: 'pre-wrap' }}>{error.stack}</pre>
          </details>
        ) : null}
      </div>
    </main>
  );
}

export default RouteErrorPage;
