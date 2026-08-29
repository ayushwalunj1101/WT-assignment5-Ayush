/**
 * One dashboard tile: a micro uppercase label, the figure in 30px monospace, and an
 * optional line of context underneath.
 *
 * `accent` adds the 3px accent left border. The accent budget allows exactly one such
 * tile per dashboard - the class-average SGPA - which is why it is not the default.
 */
export function StatCard({ label, value, context, accent = false, className }) {
  return (
    <div
      className={['stat-card', accent ? 'stat-card--accent' : null, className]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      {context ? <span className="stat-card__context">{context}</span> : null}
    </div>
  );
}

export default StatCard;
