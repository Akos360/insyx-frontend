/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

export default defineConfig({
  define: {
    // React Query persister cache buster. The version is a static "0.0.0", so a build-time
    // timestamp makes each build (not each user) discard the old persisted cache.
    __APP_VERSION__: JSON.stringify(`${pkg.version}-${Date.now()}`),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // main.tsx registers it via virtual:pwa-register: the injected registerSW.js never reloads open tabs.
      injectRegister: false,
      devOptions: { enabled: false },
      // The plugin's defaults (package name, Vue green, no icons) fail PWA installability.
      // Icons come from globe.svg via scripts/generate-pwa-icons.mjs.
      manifest: {
        name: 'Insyx',
        short_name: 'Insyx',
        description: 'Bibliometric / science-of-science explorer',
        theme_color: '#0B0F14',
        background_color: '#0B0F14',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
        ],
      },
      workbox: {
        // The main chunk exceeds Workbox's 2 MiB default, which would silently skip precaching it.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Take over at once: older bundles never send SKIP_WAITING, so tabs kept the old
        // version until all were closed. registerSW in main.tsx then reloads the page.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.maptiler\.com\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'maptiler-tiles',
              expiration: { maxEntries: 4000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        // The SPA-shell fallback must never catch a direct navigation to the API (e.g. CSV export under /v1).
        navigateFallbackDenylist: [/^\/v1\//],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
    // userEvent-heavy form tests pass alone in ~4s but hit the 5s default under a full parallel run.
    testTimeout: 15000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
      // A few points under the measured 47/45/47/48 %, so only a real drop fails CI.
      thresholds: { statements: 44, branches: 42, functions: 43, lines: 45 },
    },
  },
})
