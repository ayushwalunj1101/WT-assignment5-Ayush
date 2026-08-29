import Field from '../common/Field.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import { EM_DASH } from '../../lib/format.js';
import { ESE_MAX, MSE_MAX, SUBJECT_MAX } from '../../lib/grading.js';

/**
 * One subject: code, title, credits, MSE and ESE, plus the total, grade and outcome the
 * live preview derives from them.
 *
 * Stateless and fully controlled. It holds nothing, computes nothing and owns no ids of
 * its own - every value and every message arrives as a prop, and every keystroke leaves
 * through onFieldChange with the full form path (`subjects.2.mse`) the parent uses.
 *
 * The marks boxes are type="text" inputMode="numeric", never type="number": a number
 * input silently discards characters it dislikes, changes its value on a stray
 * scroll-wheel over a focused field, and fights spinner styling in every browser
 * differently. Here a typo stays visible until validation names it.
 */
export function SubjectMarksRow({
  index,
  subject,
  row,
  errors = {},
  onFieldChange,
  onFieldBlur,
  disabled = false,
}) {
  const values = subject ?? {};
  const prefix = `subjects.${index}.`;
  const position = index + 1;

  const change = (leaf) => (event) => onFieldChange(`${prefix}${leaf}`, event.target.value);
  const blur = (leaf) => () => onFieldBlur(`${prefix}${leaf}`);
  const errorFor = (leaf) => errors[`${prefix}${leaf}`];

  const total = row && row.total !== null && row.total !== undefined ? row.total : null;

  return (
    <fieldset className="subject-card" disabled={disabled || undefined}>
      <legend className="subject-card__legend">{`Subject ${position}`}</legend>

      <div className="subject-card__grid">
        <Field
          name={`${prefix}code`}
          label="Code"
          required
          hint="For example CS3215"
          error={errorFor('code')}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              className="input input--mono"
              value={values.code ?? ''}
              onChange={change('code')}
              onBlur={blur('code')}
              autoComplete="off"
              spellCheck="false"
            />
          )}
        </Field>

        <Field name={`${prefix}name`} label="Title" required error={errorFor('name')}>
          {(control) => (
            <input
              {...control}
              type="text"
              className="input"
              value={values.name ?? ''}
              onChange={change('name')}
              onBlur={blur('name')}
              autoComplete="off"
            />
          )}
        </Field>

        <Field
          name={`${prefix}credits`}
          label="Credits"
          hint="1 to 6. Blank counts as 4."
          error={errorFor('credits')}
          className="field--credits"
        >
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="numeric"
              className="input input--credits"
              value={values.credits ?? ''}
              onChange={change('credits')}
              onBlur={blur('credits')}
              autoComplete="off"
            />
          )}
        </Field>

        <Field
          name={`${prefix}mse`}
          label={`MSE (${MSE_MAX})`}
          required
          error={errorFor('mse')}
          className="field--mse"
        >
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="numeric"
              className="input input--marks"
              value={values.mse ?? ''}
              onChange={change('mse')}
              onBlur={blur('mse')}
              autoComplete="off"
            />
          )}
        </Field>

        <Field
          name={`${prefix}ese`}
          label={`ESE (${ESE_MAX})`}
          required
          error={errorFor('ese')}
          className="field--ese"
        >
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="numeric"
              className="input input--marks"
              value={values.ese ?? ''}
              onChange={change('ese')}
              onBlur={blur('ese')}
              autoComplete="off"
            />
          )}
        </Field>

        <div className="subject-card__derived">
          <div className="subject-card__derived-item">
            <span className="subject-card__derived-label">Total</span>
            <span className="subject-card__derived-value">
              {total === null ? EM_DASH : `${total} / ${SUBJECT_MAX}`}
            </span>
          </div>
          <div className="subject-card__derived-item">
            <span className="subject-card__derived-label">Grade</span>
            <span className="subject-card__derived-value">
              {row && row.grade ? <StatusBadge grade={row.grade} /> : EM_DASH}
            </span>
          </div>
          <div className="subject-card__derived-item">
            <span className="subject-card__derived-label">Result</span>
            <span className="subject-card__derived-value">
              {row && row.status ? <StatusBadge status={row.status} /> : EM_DASH}
            </span>
          </div>
        </div>
      </div>
    </fieldset>
  );
}

export default SubjectMarksRow;
