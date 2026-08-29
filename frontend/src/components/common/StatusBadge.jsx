/**
 * Every status on this site carries its own word. Colour is a second signal and never
 * the only one, so a monochrome printout and a colour-blind reader get the same
 * information from this badge.
 *
 * Two vocabularies, one component:
 *   <StatusBadge status="ATKT" />  the semester outcome, or a subject PASS / FAIL
 *   <StatusBadge grade="BB" />     a grade letter - plain mono type, badged only for FF
 *
 * Grades are typography, not paint: AA through DD are set in monospace 600 and only the
 * failing grade earns a coloured frame.
 */
const STATUS_TITLES = {
  ATKT: 'Allowed To Keep Term',
};

export function StatusBadge({ status, grade, className, title }) {
  if (grade) {
    const letter = String(grade).toUpperCase();

    if (letter !== 'FF') {
      return (
        <span className={['grade-letter', className].filter(Boolean).join(' ')}>{letter}</span>
      );
    }

    return (
      <span
        className={['badge', 'grade-letter--fail', className].filter(Boolean).join(' ')}
        data-grade="FF"
      >
        {letter}
      </span>
    );
  }

  if (!status) {
    return null;
  }

  const value = String(status).toUpperCase();

  return (
    <span
      className={['status-badge', className].filter(Boolean).join(' ')}
      data-status={value}
      title={title ?? STATUS_TITLES[value]}
    >
      {value}
    </span>
  );
}

export default StatusBadge;
