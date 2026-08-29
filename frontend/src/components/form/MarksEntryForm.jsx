import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import Callout from '../common/Callout.jsx';
import ErrorSummary from '../common/ErrorSummary.jsx';
import LiveSummary from './LiveSummary.jsx';
import StudentFields from './StudentFields.jsx';
import SubjectMarksRow from './SubjectMarksRow.jsx';
import useResultForm from '../../hooks/useResultForm.js';
import { emptyFormValues, toPayload } from '../../lib/format.js';
import { DEFAULT_CREDITS, SUBJECT_COUNT } from '../../lib/grading.js';

const BLANK_SUBJECT = { code: '', name: '', credits: String(DEFAULT_CREDITS), mse: '', ese: '' };

/**
 * The four-subject marks form, used unchanged for both create and edit.
 *
 * The page owns the mutation and passes it in as onSubmit(payload); this component owns
 * the form state, the validation display rules and the focus management. onSubmit is
 * expected to resolve to the useSaveResult outcome - { ok, data, error } - and never to
 * throw, but a rejection is caught anyway so a page written differently still degrades
 * into a visible message rather than an unhandled rejection.
 *
 * On a failed submit focus moves to ErrorSummary inside requestAnimationFrame, after the
 * re-render that makes the messages visible. A server rejection carrying fieldErrors is
 * merged into the same map through the same path a client-side rejection takes, which is
 * why a duplicate PRN highlights its own input instead of appearing as a banner.
 *
 * The four rows are generated from SUBJECT_COUNT by index. Repeating the markup four
 * times would make the fifth subject a copy-paste job and the fixed count invisible.
 */
export function MarksEntryForm({
  mode = 'create',
  initialValues,
  onSubmit,
  isSaving = false,
  onCancel,
  cancelTo = '/results',
  submitLabel,
}) {
  const form = useResultForm(initialValues ?? emptyFormValues());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const summaryRef = useRef(null);

  const isEdit = mode === 'edit';
  const busy = isSaving || isSubmitting;

  const focusSummary = useCallback(() => {
    window.requestAnimationFrame(() => summaryRef.current?.focus());
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError(null);

    const { valid } = form.submitAttempt();
    form.markAllTouched();
    if (!valid) {
      focusSummary();
      return;
    }
    if (typeof onSubmit !== 'function') {
      return;
    }

    setIsSubmitting(true);
    let outcome;
    try {
      outcome = await onSubmit(toPayload(form.values));
    } catch (error) {
      outcome = { ok: false, error };
    } finally {
      setIsSubmitting(false);
    }

    // A page that navigates away on success can legitimately return nothing at all.
    if (!outcome || outcome.ok || outcome.aborted) {
      return;
    }

    const mappedCount = form.applyServerErrors(outcome.error);
    if (mappedCount > 0) {
      focusSummary();
    } else {
      setSaveError(outcome.error);
    }
  };

  const subjects = Array.isArray(form.values.subjects) ? form.values.subjects : [];
  const showSummary = form.submitted && form.errorEntries.length > 0;

  return (
    <div className="entry-layout">
      <div className="entry-layout__main">
        <form className="form" noValidate onSubmit={handleSubmit}>
          {saveError ? (
            <Callout tone="error" title="This result was not saved">
              <p>{saveError.message ?? 'The request could not be completed.'}</p>
            </Callout>
          ) : null}

          {showSummary ? <ErrorSummary ref={summaryRef} entries={form.errorEntries} /> : null}

          <StudentFields
            values={form.values}
            errors={form.visibleErrors}
            onFieldChange={form.setField}
            onFieldBlur={form.touchField}
            disabled={busy}
            ownPrn={isEdit ? initialValues?.prn : null}
          />

          <fieldset className="form-section">
            <legend className="form-section__legend">
              {`Subject marks (${SUBJECT_COUNT} subjects)`}
            </legend>

            {Array.from({ length: SUBJECT_COUNT }, (unused, index) => (
              <SubjectMarksRow
                key={index}
                index={index}
                subject={subjects[index] ?? BLANK_SUBJECT}
                row={form.preview.rows[index]}
                errors={form.visibleErrors}
                onFieldChange={form.setField}
                onFieldBlur={form.touchField}
                disabled={busy}
              />
            ))}
          </fieldset>

          <div className="form-actions">
            {onCancel ? (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={onCancel}
                disabled={busy}
              >
                Cancel
              </button>
            ) : (
              <Link className="btn btn--secondary" to={cancelTo}>
                Cancel
              </Link>
            )}

            <button type="submit" className="btn btn--primary" disabled={busy} aria-busy={busy}>
              {busy
                ? 'Saving…'
                : (submitLabel ?? (isEdit ? 'Update result' : 'Save result'))}
            </button>
          </div>
        </form>
      </div>

      <aside className="entry-layout__aside">
        <LiveSummary preview={form.preview} />
      </aside>
    </div>
  );
}

export default MarksEntryForm;
