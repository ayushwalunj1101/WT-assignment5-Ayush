/**
 * The page-level notice: a bordered block with a 3px semantic left edge and no icon set.
 *
 * The tone chooses the colour tokens; the role chooses how assistive technology treats
 * it. Information and confirmations are announced politely, failures interrupt, which is
 * the split the design system asks for.
 */
export function Callout({ tone = 'info', title, children, role, actions, className, id }) {
  const isUrgent = tone === 'error' || tone === 'fail';
  const resolvedRole = role ?? (isUrgent ? 'alert' : 'status');

  return (
    <div id={id} className={['callout', `callout--${tone}`, className].filter(Boolean).join(' ')} role={resolvedRole}>
      {title ? <p className="callout__title">{title}</p> : null}
      <div className="callout__body">{children}</div>
      {actions ? <div className="callout__actions">{actions}</div> : null}
    </div>
  );
}

export default Callout;
