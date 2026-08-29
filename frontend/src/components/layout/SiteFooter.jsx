import { INSTITUTE } from '../../lib/constants.js';

/**
 * Institutional footer. Hidden on paper by print.css - the grade card carries its own
 * masthead and footer, so this chrome would only put a second letterhead on the sheet.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__identity">
          <p>{INSTITUTE.trust}</p>
          <p className="site-footer__institute">{INSTITUTE.name}</p>
          <p>{INSTITUTE.autonomy}</p>
        </div>
        <p className="site-footer__office">{INSTITUTE.office}</p>
      </div>
    </footer>
  );
}

export default SiteFooter;
