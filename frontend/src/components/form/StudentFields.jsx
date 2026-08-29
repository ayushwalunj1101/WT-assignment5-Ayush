import { useCallback, useEffect, useRef, useState } from 'react';

import Field from '../common/Field.jsx';
import { api } from '../../lib/apiClient.js';
import {
  DEFAULT_ACADEMIC_YEAR,
  PROGRAMMES,
  SEMESTERS,
} from '../../lib/constants.js';
import { formatSemesterShort } from '../../lib/format.js';
import { PRN_PATTERN, duplicatePrnMessage } from '../../lib/validation.js';

const normalisePrn = (value) => String(value ?? '').trim().toUpperCase();

/**
 * The student particulars: PRN, name, programme, semester and academic year.
 *
 * Controlled by the parent apart from one advisory of its own. Leaving the PRN box asks
 * GET /api/results/prn/{prn}/exists and, on a hit, shows the same sentence the server
 * would return on save. It is a warning rather than an error: uniqueness is the server
 * rule, this is only an early word so a clerk is not told about it after typing four
 * subjects of marks. A failed or aborted check is swallowed - the save still catches it.
 */
export function StudentFields({
  values,
  errors = {},
  onFieldChange,
  onFieldBlur,
  disabled = false,
  ownPrn,
}) {
  const [duplicatePrn, setDuplicatePrn] = useState(null);
  const controllerRef = useRef(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const checkPrn = useCallback(
    async (raw) => {
      const prn = normalisePrn(raw);
      controllerRef.current?.abort();
      controllerRef.current = null;

      // The record being edited already owns its PRN; warning about it would be nonsense.
      if (!PRN_PATTERN.test(prn) || prn === normalisePrn(ownPrn)) {
        setDuplicatePrn(null);
        return;
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      try {
        const answer = await api.prnExists(prn, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setDuplicatePrn(answer?.exists ? prn : null);
        }
      } catch {
        // Advisory only: an unreachable backend must not block data entry.
        setDuplicatePrn(null);
      }
    },
    [ownPrn],
  );

  const change = (path) => (event) => onFieldChange(path, event.target.value);
  const blur = (path) => () => onFieldBlur(path);

  const handlePrnChange = (event) => {
    setDuplicatePrn(null);
    onFieldChange('prn', event.target.value);
  };

  const handlePrnBlur = (event) => {
    onFieldBlur('prn');
    checkPrn(event.target.value);
  };

  return (
    <fieldset className="form-section" disabled={disabled || undefined}>
      <legend className="form-section__legend">Student particulars</legend>

      <div className="student-fields__grid">
        <Field
          name="prn"
          label="PRN"
          required
          hint="VIT Pune format, for example 122B1F0034"
          error={errors.prn}
          warning={duplicatePrn ? duplicatePrnMessage(duplicatePrn) : null}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              className="input input--prn"
              value={values.prn ?? ''}
              onChange={handlePrnChange}
              onBlur={handlePrnBlur}
              autoComplete="off"
              spellCheck="false"
              maxLength={10}
            />
          )}
        </Field>

        <Field
          name="studentName"
          label="Student name"
          required
          hint="As printed on the university record"
          error={errors.studentName}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              className="input"
              value={values.studentName ?? ''}
              onChange={change('studentName')}
              onBlur={blur('studentName')}
              autoComplete="off"
              maxLength={60}
            />
          )}
        </Field>

        <Field
          name="programme"
          label="Programme"
          required
          error={errors.programme}
          className="field--wide"
        >
          {(control) => (
            <select
              {...control}
              className="select"
              value={values.programme ?? ''}
              onChange={change('programme')}
              onBlur={blur('programme')}
            >
              {PROGRAMMES.map((programme) => (
                <option key={programme} value={programme}>
                  {programme}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field name="semester" label="Semester" required error={errors.semester}>
          {(control) => (
            <select
              {...control}
              className="select"
              value={values.semester ?? ''}
              onChange={change('semester')}
              onBlur={blur('semester')}
            >
              {SEMESTERS.map((semester) => (
                <option key={semester} value={String(semester)}>
                  {formatSemesterShort(semester)}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field
          name="academicYear"
          label="Academic year"
          hint={`Optional. Format ${DEFAULT_ACADEMIC_YEAR}.`}
          error={errors.academicYear}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              className="input input--mono"
              value={values.academicYear ?? ''}
              onChange={change('academicYear')}
              onBlur={blur('academicYear')}
              autoComplete="off"
              maxLength={7}
              placeholder={DEFAULT_ACADEMIC_YEAR}
            />
          )}
        </Field>
      </div>
    </fieldset>
  );
}

export default StudentFields;
