import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import AsyncBoundary from '../components/common/AsyncBoundary.jsx';
import Callout from '../components/common/Callout.jsx';
import GradeCard from '../components/results/GradeCard.jsx';
import GradeCardToolbar from '../components/results/GradeCardToolbar.jsx';
import { RESOURCE_STATUS } from '../hooks/useApiResource.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import usePrint from '../hooks/usePrint.js';
import useResult from '../hooks/useResult.js';
import { api } from '../lib/apiClient.js';
import { APP_NAME } from '../lib/constants.js';
import { gradeSheetFilename } from '../lib/format.js';
import { ResultNotFound } from './NotFoundPage.jsx';

/** Long enough for webfonts and layout to settle before the dialog snapshots the page. */
const AUTO_PRINT_DELAY_MS = 250;

/**
 * The grade sheet - the artefact the application exists to produce, and the
 * print target.
 *
 * Everything on the sheet comes from the server's response. The live preview in
 * the entry form is provisional; this page never recomputes anything, so what a
 * student receives on paper is exactly what is stored.
 */
export function GradeCardPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const resource = useResult(id);
  const result = resource.data;
  const notFound =
    resource.status === RESOURCE_STATUS.ERROR && Boolean(resource.error?.isNotFound);

  useDocumentTitle(
    notFound
      ? `Result not found | ${APP_NAME}`
      : result
        ? `Grade Sheet ${result.prn} | ${APP_NAME}`
        : `Grade Sheet | ${APP_NAME}`,
  );

  // usePrint swaps the document title for the duration of the dialog so
  // "Save as PDF" offers 122B1F0034_Semester-5_GradeSheet.pdf.
  const print = usePrint(result ? gradeSheetFilename(result.prn, result.semester) : '');

  /*
   * A save on the entry form lands here with its confirmation in history state.
   * It is copied into component state and then stripped from the history entry,
   * so a reload - or Back and Forward over this page - does not re-announce a
   * save that happened minutes ago.
   */
  const [flash, setFlash] = useState(() => location.state?.flash ?? '');

  useEffect(() => {
    const message = location.state?.flash;
    if (!message) {
      return;
    }
    setFlash(message);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location.pathname, location.search, location.state, navigate]);

  /* Deep link from the register straight to a printout: /results/:id?print=1 */
  const printParam = searchParams.get('print');
  const autoPrintedRef = useRef(false);

  useEffect(() => {
    if (autoPrintedRef.current || printParam !== '1' || !result) {
      return undefined;
    }
    // The flag is set when the dialog actually opens, not when the timer is
    // scheduled, so StrictMode's mount-unmount-mount in development still
    // prints exactly once rather than not at all.
    const timer = window.setTimeout(() => {
      autoPrintedRef.current = true;
      print();
    }, AUTO_PRINT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [print, printParam, result]);

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const handleDelete = useCallback(async () => {
    if (!result) {
      return;
    }
    // window.confirm rather than a hand-rolled modal: it is natively accessible
    // and focus-trapped by the browser, and this is the only destructive action
    // in the application.
    const confirmed = window.confirm(
      `Delete the result for ${result.prn} (${result.studentName})? This cannot be undone.`,
    );
    if (!confirmed) {
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);
    try {
      // Deliberately unsignalled: a delete already in flight must finish even if
      // the user navigates away mid-request.
      await api.deleteResult(result.id);
      navigate('/results', {
        replace: true,
        state: { flash: `Result for ${result.prn} deleted.` },
      });
    } catch (error) {
      setDeleteError(error);
      setIsDeleting(false);
    }
  }, [navigate, result]);

  if (notFound) {
    return <ResultNotFound id={id} message={resource.error?.message} />;
  }

  return (
    <>
      {flash ? (
        <Callout tone="success" role="status">
          {flash}
        </Callout>
      ) : null}

      {deleteError ? (
        <Callout tone="error" role="alert" title="The result could not be deleted">
          {deleteError.message}
        </Callout>
      ) : null}

      <AsyncBoundary
        {...resource}
        loadingLabel="Loading the grade sheet"
        errorTitle="The grade sheet could not be loaded"
      >
        {(data) => (
          <>
            <GradeCardToolbar
              result={data}
              editTo={`/results/${data.id}/edit`}
              onPrint={print}
              onDelete={handleDelete}
              isDeleting={isDeleting}
            />
            {/* GradeCard carries its own legend and the adopted-table note in
                its footer, so the page must not repeat them underneath. */}
            <GradeCard result={data} />
          </>
        )}
      </AsyncBoundary>
    </>
  );
}

export default GradeCardPage;
