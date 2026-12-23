import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './design/theme.css';
import { activateLocale, DEFAULT_LOCALE } from './i18n/index.ts';
import { createAppRouter } from './router.ts';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

await activateLocale(DEFAULT_LOCALE);
createRoot(container).render(
  <StrictMode>
    <App router={createAppRouter({ basepath: import.meta.env.BASE_URL })} />
  </StrictMode>,
);
