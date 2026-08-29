import { Link, NavLink, useLocation } from 'react-router-dom';

import { APP_NAME, NAV_ITEMS } from '../../lib/constants.js';
import ThemeToggle from './ThemeToggle.jsx';

/**
 * NavLink treats a prefix match as active, so '/results' would light up on
 * '/results/new' alongside 'Enter Result'. Forcing an exact match while a more specific
 * nav target is the current page gives longest-match semantics and keeps NavLink's own
 * aria-current="page" on exactly one link.
 */
function isExactOnly(item, pathname) {
  if (item.end) {
    return true;
  }
  return NAV_ITEMS.some(
    (other) =>
      other.to !== item.to &&
      other.to.startsWith(`${item.to}/`) &&
      (pathname === other.to || pathname.startsWith(`${other.to}/`)),
  );
}

export function SiteHeader() {
  const { pathname } = useLocation();

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="site-header__brand">
          <span className="site-header__emblem" aria-hidden="true">
            V
          </span>
          <span className="site-header__titles">
            <span className="site-header__wordmark">Vishwakarma Institute of Technology</span>
            <span className="site-header__kicker">{APP_NAME}</span>
          </span>
        </Link>

        <nav className="site-header__nav" aria-label="Primary">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={isExactOnly(item, pathname)}
                  className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export default SiteHeader;
