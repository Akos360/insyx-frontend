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
registerSW({ immediate: true });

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
