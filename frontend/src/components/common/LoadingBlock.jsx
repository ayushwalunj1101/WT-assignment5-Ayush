/**
 * The waiting state. The rows stand in for the shape that is coming, but the word
 * "Loading" is real text in a live region: under prefers-reduced-motion the pulse stops
 * and that sentence is the only thing left saying anything is happening.
 */
export function LoadingBlock({ label = 'Loading…', rows = 3, className }) {
  return (
    <div
      className={['loading-block', className].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
    >
      <p className="loading-block__text">{label}</p>
      {Array.from({ length: Math.max(1, rows) }, (unused, index) => (
        <div key={index} className="loading-block__row" aria-hidden="true" />
      ))}
    </div>
  );
}

export default LoadingBlock;
