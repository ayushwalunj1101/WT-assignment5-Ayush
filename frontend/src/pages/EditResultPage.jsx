import { useCallback, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import AsyncBoundary from '../components/common/AsyncBoundary.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import MarksEntryForm from '../components/form/MarksEntryForm.jsx';
import { RESOURCE_STATUS } from '../hooks/useApiResource.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useResult from '../hooks/useResult.js';
import useSaveResult from '../hooks/useSaveResult.js';
import { APP_NAME } from '../lib/constants.js';
import { fromResult } from '../lib/format.js';
import { ResultNotFound } from './NotFoundPage.jsx';

/**
 * The same marks form in `mode="edit"`, seeded from the saved record.
 *
 * PUT is a full replace: every computed value - totals, grades, credits, SGPA
 * and the overall result - is recalculated server-side from the submitted
 * marks, so this page sends the whole document back rather than a patch.
 */
export function EditResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const resource = useResult(id);
  const { save, isSaving } = useSaveResult();

  const result = resource.data;
  // A 404 is a wrong address, not a failure: it gets the not-found view rather
  // than the retry banner AsyncBoundary shows for a network or 5xx error.
  const notFound =
    resource.status === RESOURCE_STATUS.ERROR && Boolean(resource.error?.isNotFound);

  useDocumentTitle(
    notFound
      ? `Result not found | ${APP_NAME}`
      : result
        ? `Edit ${result.prn} | ${APP_NAME}`
        : `Edit Result | ${APP_NAME}`,
  );

  const initialValues = useMemo(() => (result ? fromResult(result) : null), [result]);

  const handleSubmit = useCallback(
    async (payload) => {
      const outcome = await save(payload, id);
      if (outcome.ok) {
        navigate(`/results/${outcome.data.id}`, {
          replace: true,
          state: { flash: `Result for ${outcome.data.prn} updated successfully.` },
        });
      }
      return outcome;
    },
    [id, navigate, save],
  );

  if (notFound) {
    return <ResultNotFound id={id} message={resource.error?.message} />;
  }

  return (
    <>
      <PageHeader
        eyebrow="Amend record"
        title="Edit Result"
        description="Correct the marks, the subject titles or the student's particulars. Saving recomputes every grade, credit total and the SGPA from scratch."
        actions={
          result ? (
            <Link className="btn btn--secondary" to={`/results/${result.id}`}>
              Back to the grade sheet
            </Link>
          ) : null
        }
      />

      <AsyncBoundary
        {...resource}
        loadingLabel="Loading the result"
        errorTitle="The result could not be loaded"
      >
        {(data) => (
          // Keyed on the record: navigating from one edit screen to another
          // re-seeds the form instead of leaving the previous student's marks
          // in the inputs.
          <MarksEntryForm
            key={data.id}
            mode="edit"
            resultId={data.id}
            initialValues={initialValues}
            onSubmit={handleSubmit}
            isSaving={isSaving}
            submitLabel="Save changes"
            cancelTo={`/results/${data.id}`}
          />
        )}
      </AsyncBoundary>
    </>
  );
}

export default EditResultPage;
