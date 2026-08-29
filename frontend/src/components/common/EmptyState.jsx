/**
 * Shown inside the surface it replaces: a hairline square, a title, one sentence and at
 * most one secondary action. No illustration and no emoji - the register of an
 * examination office does not need cheering up.
 *
 * The heading level is a prop because the same block appears directly under a page h1
 * on the register and inside a panel that already has its own h2 on the dashboard.
 */
export function EmptyState({
  title = 'No results on record.',
  description = 'Enter marks for four subjects to generate a grade sheet.',
  action,
  headingLevel = 2,
  className,
  children,
}) {
  const Heading = `h${headingLevel}`;

  return (
    <div className={['empty-state', className].filter(Boolean).join(' ')}>
      <div className="empty-state__glyph" aria-hidden="true" />
      <Heading className="empty-state__title">{title}</Heading>
      {description ? <p className="empty-state__text">{description}</p> : null}
      {children}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
