import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import Callout from '../common/Callout.jsx';
import { api } from '../../lib/apiClient.js';
import { gradeSheetFilename } from '../../lib/format.js';
import usePrint from '../../hooks/usePrint.js';

/**
 * Print, Edit and Delete for one grade sheet. Removed from the printout, because a row
 * of buttons is not part of a statement of marks.
 *
 * Printing retitles the document first, so the browser offers
 * 122B1F0034_Semester-5_GradeSheet.pdf rather than the page heading. The page can pass
 * its own print callback when it also handles ?print=1, so both entry points drive the
 * same function.
 *
 * Deletion confirms through window.confirm. A hand-rolled modal would need a focus trap,
 * an escape handler and a restore-focus path that nothing else in this application
 * requires; the native dialog is accessible, unmissable and correct on every platform.
 */
export function GradeCardToolbar({ result, onPrint }) {
  const navigate = useNavigate();
  const fallbackPrint = usePrint(gradeSheetFilename(result?.prn, result?.semester));
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  if (!result) {
    return null;
  }

  const print = onPrint ?? fallbackPrint;

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete the result for ${result.prn}? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    setDeleteError(null);
    setIsDeleting(true);
    try {
      await api.deleteResult(result.id);
      navigate('/results', {
        replace: true,
        state: { flash: `Result for ${result.prn} deleted.` },
      });
    } catch (error) {
      // Only on failure: a success unmounts this component on the next line.
      setIsDeleting(false);
      setDeleteError(error);
    }
  };

  return (
    <div className="grade-card-toolbar no-print">
      {deleteError ? (
        <Callout
          tone="error"
          title="This result was not deleted"
          className="grade-card-toolbar__spacer"
        >
          <p>{deleteError.message ?? 'The request could not be completed.'}</p>
        </Callout>
      ) : null}

      <button type="button" className="btn btn--primary" onClick={print}>
        Print
      </button>

      <Link className="btn btn--secondary" to={`/results/${result.id}/edit`}>
        Edit
      </Link>

      <button
        type="button"
        className="btn btn--destructive"
        onClick={handleDelete}
        disabled={isDeleting}
        aria-busy={isDeleting}
      >
        {isDeleting ? 'Deleting…' : 'Delete'}
      </button>
    </div>
  );
}

export default GradeCardToolbar;
