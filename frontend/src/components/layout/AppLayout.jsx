import { Outlet } from 'react-router-dom';

import SkipLink from './SkipLink.jsx';
import SiteHeader from './SiteHeader.jsx';
import RouteFocus from './RouteFocus.jsx';
import SiteFooter from './SiteFooter.jsx';

/**
 * The single layout route. Every real route is a child, so the chrome mounts once and
 * only <main> re-renders on navigation.
 */
export function AppLayout() {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <RouteFocus />
      <main id="main" tabIndex={-1} className="container">
        <Outlet />
      </main>
      <SiteFooter />
    </>
  );
}

export default AppLayout;
