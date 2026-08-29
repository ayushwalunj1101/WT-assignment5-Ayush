import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';

import router from './router.jsx';
import { applyTheme, readStoredTheme } from './hooks/useTheme.js';

/*
 * Cascade order is fixed and load-bearing: tokens define the custom properties every
 * later sheet reads, base resets and sets the defaults, then layout, then components,
 * then the three view-specific sheets, and print last so its overrides always win.
 */
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/forms.css';
import './styles/table.css';
import './styles/gradecard.css';
import './styles/print.css';

// Stamped at module scope, before React renders, so the first paint is already in the
// stored theme. index.html does the same thing even earlier for the very first load;
// this call keeps the two in step after a hot reload.
applyTheme(readStoredTheme());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} future={{ v7_startTransition: true }} />
  </StrictMode>,
);
