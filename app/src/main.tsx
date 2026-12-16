import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { installChunkLoadRecovery } from '@/lib/chunkReload';
import { initFeedback } from '@/lib/feedback';
import { initTheme } from '@/lib/theme';
import '@/styles/index.css';

// Catches asset-load failures outside React, such as a failed entry bundle or
// module preload, which would blank the page before React mounts.
installChunkLoadRecovery();

// index.html's boot script already applied the theme before first paint. This
// syncs the theme-colour meta and starts the OS listener for Auto.
initTheme();

// No audio is created until a gesture asks for a sound.
initFeedback();

const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
