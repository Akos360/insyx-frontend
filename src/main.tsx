import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts, latin + latin-ext only (Slovak diacritics), so no request goes to Google Fonts.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-400.css';
import '@fontsource/ibm-plex-sans/latin-ext-500.css';
import '@fontsource/ibm-plex-sans/latin-ext-600.css';
import '@fontsource/ibm-plex-sans/latin-ext-700.css';
import '@fontsource/ibm-plex-mono/latin-ext-400.css';
import '@fontsource/ibm-plex-mono/latin-ext-500.css';
import './App.css';
import './styles/ui-kit.css';
import App from './App.tsx'
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createPersistedQueryClient } from "./lib/queryPersist";
import { registerSW } from "virtual:pwa-register";

// Reloads the tab once a new service worker takes control after a redeploy (no-op without SW support).
// Browsers only check for a new worker on a full page load, which an SPA rarely does,
// so also check every 15 minutes and whenever the tab becomes visible.
const SW_CHECK_MS = 15 * 60 * 1000;
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => {
      // Offline: try again next time.
      registration.update().catch(() => {});
    };
    setInterval(check, SW_CHECK_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  },
});

// After a redeploy an old tab can request a content-hashed lazy chunk that no longer exists.
// Reload once for the new index.html; the timestamp guard stops a loop if it is really missing.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('chunkReloadAt') ?? 0);
  if (Date.now() - last > 10_000) {
    sessionStorage.setItem('chunkReloadAt', String(Date.now()));
    window.location.reload();
  }
});

const { queryClient, persistOptions } = createPersistedQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
)
