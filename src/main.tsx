import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import App from './App';
import { LangProvider } from './i18n/LangProvider';
import { ThemeProvider } from './theme/ThemeProvider';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <App />
      </LangProvider>
    </ThemeProvider>
  </StrictMode>,
);

// Fade the loader out once the page is drawn. It stays at least 0.7 s from navigation so it never just flickers.
const loader = document.getElementById('loader');
if (loader) {
  setTimeout(() => {
    loader.classList.add('done');
    setTimeout(() => loader.remove(), 600);
  }, Math.max(0, 700 - performance.now()));
}
