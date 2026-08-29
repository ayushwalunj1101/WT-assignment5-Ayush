import { createBrowserRouter, Navigate } from 'react-router-dom';

import AppLayout from './components/layout/AppLayout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ResultsListPage from './pages/ResultsListPage.jsx';
import NewResultPage from './pages/NewResultPage.jsx';
import EditResultPage from './pages/EditResultPage.jsx';
import GradeCardPage from './pages/GradeCardPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RouteErrorPage from './pages/RouteErrorPage.jsx';

/*
 * No loader/action anywhere: data fetching stays in plain hooks so the app would
 * survive a router swap. createBrowserRouter is used purely for errorElement and a
 * single declarative route table.
 *
 * 'results/new' winning over 'results/:id' is v6 route *ranking* (static segments beat
 * dynamic ones), not array order. Reordering these entries changes nothing.
 */
const routes = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'results', element: <ResultsListPage /> },
      { path: 'results/new', element: <NewResultPage /> },
      { path: 'results/:id', element: <GradeCardPage /> },
      { path: 'results/:id/edit', element: <EditResultPage /> },
      { path: 'dashboard', element: <Navigate to="/" replace /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes, {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});

export default router;
