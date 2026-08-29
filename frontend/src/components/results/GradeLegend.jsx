import useGradeScale from '../../hooks/useGradeScale.js';
import { GRADING_NOTE } from '../../lib/constants.js';

/** The separator between legend entries: AA=10 · AB=9 · BB=8 ... */
const SEPARATOR = '·';

/**
 * The grade points strip - AA=10 through FF=0 - and the sentence that says where the
 * table came from.
 *
 * The legend is part of the credential rather than decoration, so it must render even
 * with the backend down: useGradeScale falls back to the same constants that drive the
 * live preview, and a caller that already holds the scale can pass `grades` and skip the
 * question entirely.
 *
 * The disclaimer is not optional wording. VIT Pune publishes the grade points and the
 * 40% pass floor but no marks-to-grade band table, so a document printing bands has to
 * say that they were adopted here.
 */
export function GradeLegend({ grades, note, showNote = true, standalone = false, className }) {
  const { scale } = useGradeScale();
  const bands = grades ?? scale.grades;
  const noteText = note ?? scale.note ?? GRADING_NOTE;

  const strip = (
    <ul
      className={['grade-legend', standalone ? null : className].filter(Boolean).join(' ')}
      aria-label="Grade points"
    >
      {bands.map((band, index) => (
        <li key={band.grade} className="grade-legend__item">
          {`${band.grade}=${band.gradePoint}`}
          {index < bands.length - 1 ? (
            <span className="grade-legend__sep" aria-hidden="true">
              {` ${SEPARATOR}`}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );

  if (!showNote && !standalone) {
    return strip;
  }

  /*
   * Standalone, the modifier class is a wrapper rather than a second class on the list:
   * it contributes the sheet width, the top rule and the outer margin, which have to
   * enclose the note as well as the strip.
   */
  return (
    <div
      className={[standalone ? 'grade-legend--standalone' : null, standalone ? className : null]
        .filter(Boolean)
        .join(' ')}
    >
      {strip}
      {showNote ? <p className="grade-legend__note">{noteText}</p> : null}
    </div>
  );
}

export default GradeLegend;
