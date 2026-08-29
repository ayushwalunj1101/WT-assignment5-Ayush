import { Link } from 'react-router-dom';

import PageHeader from '../components/common/PageHeader.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { APP_NAME } from '../lib/constants.js';

/**
 * The not-found view for a single record.
 *
 * A 404 from GET /api/results/{id} is a wrong address, not a failure, so the
 * grade card and the edit form render this instead of a red error banner. It
 * lives beside the route-level 404 because it is the same page, phrased for one
 * record.
 *
 * It deliberately sets no document title: a child effect runs before its
 * parent's, so the page that renders this owns the title and folds the
 * not-found case into it.
 */
export function ResultNotFound({ id, message }) {
  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Result not found"
        description={message || `No result found with id ${id}.`}
      />
      <p className="measure">
        The record may have been deleted, or the address may have been mistyped. The
        register lists every result currently on file.
      </p>
      <div className="btn-group">
        <Link className="btn btn--primary" to="/results">
          Back to the register
        </Link>
        <Link className="btn btn--secondary" to="/results/new">
          Enter a result
        </Link>
      </div>
    </>
  );
}

export function NotFoundPage() {
  useDocumentTitle(`Page not found | ${APP_NAME}`);

  return (
    <>
      <PageHeader
        eyebrow="404"
        title="Page not found"
        description="There is no page at this address."
      />
      <p className="measure">
        The portal has four screens: the dashboard, the register of results, the marks
        entry form and a grade sheet for each student.
      </p>
      <div className="btn-group">
        <Link className="btn btn--primary" to="/">
          Go to the dashboard
        </Link>
        <Link className="btn btn--secondary" to="/results">
          Browse the register
        </Link>
      </div>
    </>
  );
}

export default NotFoundPage;
