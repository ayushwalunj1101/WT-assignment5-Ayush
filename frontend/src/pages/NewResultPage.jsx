import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import PageHeader from '../components/common/PageHeader.jsx';
import MarksEntryForm from '../components/form/MarksEntryForm.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useSaveResult from '../hooks/useSaveResult.js';
import { APP_NAME } from '../lib/constants.js';
import { emptyFormValues } from '../lib/format.js';

/**
 * Marks entry for a student who is not yet on file.
 *
 * The page owns the mutation and the navigation; the form owns the fields and
 * the error display. `handleSubmit` therefore does both jobs and returns the
 * outcome either way, so a rejected save flows straight back into the form's
 * field map and focus handling instead of being swallowed here.
 */
export function NewResultPage() {
  useDocumentTitle(`Enter Result | ${APP_NAME}`);

  const navigate = useNavigate();
  const { save, isSaving } = useSaveResult();

  // Built once: the four VIT Pune courses are seeded, and re-seeding them on
  // every render would fight the form's own state.
  const initialValues = useMemo(() => emptyFormValues(), []);

  const handleSubmit = useCallback(
    async (payload) => {
      const outcome = await save(payload);
      if (outcome.ok) {
        /*
         * replace: a half-filled form is not somewhere the back button should
         * return to. The flash rides along in history state - the one piece of
         * cross-screen data in the application - and the grade card consumes it
         * on arrival.
         */
        navigate(`/results/${outcome.data.id}`, {
          replace: true,
          state: { flash: `Result for ${outcome.data.prn} saved successfully.` },
        });
      }
      return outcome;
    },
    [navigate, save],
  );

  return (
    <>
      <PageHeader
        eyebrow="New entry"
        title="Enter Result"
        description="Four subjects, MSE out of 30 and ESE out of 70. Totals, grades and SGPA are previewed while you type and recomputed by the server on save."
      />

      <MarksEntryForm
        mode="create"
        initialValues={initialValues}
        onSubmit={handleSubmit}
        isSaving={isSaving}
        submitLabel="Save result"
        cancelTo="/results"
      />
    </>
  );
}

export default NewResultPage;
