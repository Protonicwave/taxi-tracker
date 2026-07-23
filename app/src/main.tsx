import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { installChunkLoadRecovery } from '@/lib/chunkReload';
import { initTheme } from '@/lib/theme';
import '@/styles/index.css';

// Recover from asset-load failures that escape React entirely — a failed entry
// bundle or module preload that would blank the page before React can mount.
installChunkLoadRecovery();

// The boot script in index.html stamped the stored theme before first paint;
// this re-applies it (idempotent), syncs the browser theme-colour and starts
// the live OS listener that keeps Auto in step mid-session.
initTheme();

const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
