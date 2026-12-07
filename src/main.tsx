import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './App.css';
import './styles/ui-kit.css';
import App from './App.tsx'
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createPersistedQueryClient } from "./lib/queryPersist";
import { registerSW } from "virtual:pwa-register";

// autoUpdate mode: once a new service worker takes control after a redeploy,
// this reloads the page so the tab runs the new bundle instead of the old one.
// No-op where service workers aren't available (plain-http non-localhost hosts).
// The browser only checks for a new service worker on a full page load, which a
// single-page app rarely does, so an open tab stayed on the old bundle after a
// deploy. Check every 15 minutes and whenever the tab becomes visible again.
const SW_CHECK_MS = 15 * 60 * 1000;
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => { registration.update().catch(() => { /* offline: try again next time */ }); };
    setInterval(check, SW_CHECK_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  },
});

// After a redeploy an old tab can request a lazy chunk that no longer exists
// (filenames are content-hashed). Reload once to pick up the new index.html;
// the timestamp guard stops a reload loop if the chunk is really missing.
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
