/**
 * The one h1 of the page it heads, plus an eyebrow, an optional description capped at
 * the reading measure, and a right-aligned actions slot that print.css strips.
 */
export function PageHeader({ eyebrow, title, description, actions, className, id, children }) {
  return (
    <header className={['page-header', className].filter(Boolean).join(' ')}>
      <div className="page-header__inner">
        <div className="page-header__text">
          {eyebrow ? <span className="page-header__eyebrow">{eyebrow}</span> : null}
          <h1 id={id} className="page-header__title">
            {title}
          </h1>
          {description ? <p className="page-header__description">{description}</p> : null}
          {children}
        </div>
        {actions ? <div className="page-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}

export default PageHeader;
