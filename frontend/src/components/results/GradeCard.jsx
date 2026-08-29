import GradeLegend from './GradeLegend.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import { GRADING_NOTE, INSTITUTE } from '../../lib/constants.js';
import {
  EM_DASH,
  formatDate,
  formatGeneratedStamp,
  formatInteger,
  formatMarks,
  formatPercentage,
  formatSemester,
  formatSgpa,
} from '../../lib/format.js';

/**
 * F.Y. / S.Y. / T.Y. / B.Tech. is the Maharashtra year naming. The third-year label is
 * the one the specification fixes verbatim; the other three follow its pattern so a
 * sheet for another semester does not print a year the student is not in.
 */
function yearLabel(semester) {
  if (semester === 1 || semester === 2) return 'F.Y. (First Year)';
  if (semester === 3 || semester === 4) return 'S.Y. (Second Year)';
  if (semester === 7 || semester === 8) return 'B.Tech. (Final Year)';
  return INSTITUTE.yearLabel;
}

function Particular({ label, value, mono = false }) {
  return (
    <div className="grade-card__particular">
      <dt>{label}</dt>
      <dd className={mono ? 'num' : undefined}>{value}</dd>
    </div>
  );
}

/**
 * The statement of marks: the artefact this application exists to produce, and the only
 * page that is designed for paper first.
 *
 * It renders server values and nothing else. Every total, grade, grade point, SGPA and
 * status on this sheet was computed by GradeCalculator and stored; recomputing any of
 * them here would create a second authority and, sooner or later, a document that
 * disagrees with the database it was printed from.
 *
 * The hierarchy is deliberate and fixed: heavy rule, institute in serif, hairline,
 * particulars, the marks table in tabular monospace, heavy rule, then the SGPA at 42px -
 * the largest figure on the page and the only type at that size anywhere in the
 * application.
 *
 * The institute name is the page h1. This page has no PageHeader: a second title above a
 * letterhead would be redundant on screen and would print above the sheet.
 */
export function GradeCard({ result, generatedAt }) {
  if (!result) {
    return null;
  }

  const subjects = Array.isArray(result.subjects) ? result.subjects : [];

  return (
    <article className="grade-card" aria-label={INSTITUTE.documentTitle}>
      <header className="grade-card__masthead">
        <div className="grade-card__emblem" aria-hidden="true">
          V
        </div>
        <p className="grade-card__trust">{INSTITUTE.trust}</p>
        <h1 className="grade-card__institute">{INSTITUTE.name}</h1>
        <p className="grade-card__autonomy">{INSTITUTE.autonomy}</p>
        <p className="grade-card__office">{INSTITUTE.office}</p>
        <p className="grade-card__doctitle">{INSTITUTE.documentTitle}</p>
      </header>

      <dl className="grade-card__particulars">
        <Particular label="Student Name" value={result.studentName} />
        <Particular label="PRN" value={result.prn} mono />
        <Particular label="Programme / Branch" value={result.programme} />
        <Particular label="Year" value={yearLabel(result.semester)} />
        <Particular label="Semester" value={formatSemester(result.semester)} mono />
        <Particular label="Academic Year" value={result.academicYear ?? EM_DASH} mono />
        <Particular
          label="Date of Declaration"
          value={formatDate(result.updatedAt ?? result.createdAt)}
          mono
        />
      </dl>

      <table className="marks-table">
        <caption>Subject-wise Performance</caption>
        <thead>
          <tr>
            <th scope="col">Code</th>
            <th scope="col">Subject</th>
            <th scope="col">Credits</th>
            <th scope="col">MSE (30)</th>
            <th scope="col">ESE (70)</th>
            <th scope="col">Total (100)</th>
            <th scope="col">Grade</th>
            <th scope="col">Points</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject) => (
            <tr key={subject.code}>
              <td data-label="Code">{subject.code}</td>
              <td data-label="Subject">{subject.name}</td>
              <td data-label="Credits">{subject.credits}</td>
              <td data-label="MSE (30)">{subject.mseMarks}</td>
              <td data-label="ESE (70)">{subject.eseMarks}</td>
              <td data-label="Total (100)">{subject.totalMarks}</td>
              <td data-label="Grade">
                <StatusBadge grade={subject.grade} />
              </td>
              <td data-label="Points">{subject.gradePointsEarned}</td>
              <td data-label="Result">
                <StatusBadge status={subject.status} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Aggregate</td>
            <td data-label="Credits">{formatInteger(result.totalCredits)}</td>
            <td />
            <td />
            <td data-label="Total (100)">{formatInteger(result.totalMarksObtained)}</td>
            <td />
            <td data-label="Points">{formatInteger(result.totalGradePoints)}</td>
            <td />
          </tr>
        </tfoot>
      </table>

      <div className="grade-card__summary">
        <dl className="summary-facts">
          <div className="summary-fact">
            <dt className="summary-fact__label">Total Marks Obtained</dt>
            <dd className="summary-fact__value">
              {formatMarks(result.totalMarksObtained, result.maxMarks)}
            </dd>
          </div>
          <div className="summary-fact">
            <dt className="summary-fact__label">Percentage</dt>
            <dd className="summary-fact__value">{formatPercentage(result.percentage)}</dd>
          </div>
          <div className="summary-fact">
            <dt className="summary-fact__label">Result</dt>
            <dd className="summary-fact__value">
              <StatusBadge status={result.resultStatus} />
            </dd>
          </div>
        </dl>

        <div className="sgpa-panel">
          <span className="sgpa-panel__label">SGPA</span>
          {/* Always two decimals: the API sends 8.5 because JSON has no trailing zeros,
              and a grade sheet that printed 8.5 would not look like one. */}
          <span className="sgpa-panel__value">{formatSgpa(result.sgpa)}</span>
          <span className="sgpa-panel__sub">out of 10.00</span>
        </div>
      </div>

      <footer className="grade-card__footer">
        <GradeLegend showNote={false} />

        <div className="grade-card__footer-row">
          <p>{INSTITUTE.computerGenerated}</p>
          <p className="grade-card__generated">{formatGeneratedStamp(generatedAt)}</p>
        </div>

        <p className="grade-card__disclaimer">{GRADING_NOTE}</p>

        <div className="grade-card__signature print-only">{INSTITUTE.signatory}</div>
      </footer>
    </article>
  );
}

export default GradeCard;
