import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/opsz.css';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/illustrations.css';

// A new version of the site removes the old files, so a page that was open before then has to load again.
addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('pocket-reload') ?? 0);
  if (Date.now() - last < 30_000) return;
  event.preventDefault();
  sessionStorage.setItem('pocket-reload', String(Date.now()));
  location.reload();
});

export const mount = (page: ReactNode) => createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>);
