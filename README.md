# Insyx Frontend

React SPA for Insyx — a Science-of-Science Explorer. Allows browsing, searching, and visualizing bibliometric data (papers, authors, citation networks), with a login/register account system.

## Technology Stack

- `React 19` — component-based UI
- `TypeScript` — type safety
- `Vite` — dev server and production bundler
- `React Router v7` — client-side routing
- `TanStack React Query` — async data fetching and caching
- `Axios` — HTTP client
- `ECharts` (`echarts-for-react`) — interactive charts
- `MapLibre GL JS` — vector tile globe with full zoom quality; 3D institution pillars (fill-extrusion) and an optional country choropleth
- `deck.gl` (`@deck.gl/maplibre` `ArcLayer`) — 3D collaboration arcs inside the MapLibre map; loaded on demand, only once arcs are shown
- `React Icons` (`react-icons/lu`, Lucide set) — icon library for the redesigned app shell/pages
- `IBM Plex Sans` / `IBM Plex Mono` — UI and tabular-number typefaces, self-hosted via `@fontsource` (latin + latin-ext subsets, imported in `main.tsx`); nothing is loaded from Google Fonts
- `Vitest` + `@testing-library/react` — unit tests
- `Playwright` + `@axe-core/playwright` — end-to-end smoke and accessibility tests (`e2e/`)
- `ESLint` — linting
- `Nginx` + `Docker` — production static hosting

## Authentication

Login, registration, "forgot password", and Google sign-in all live on `/` (and `/forgot-password`, `/reset-password`). Sessions are httpOnly cookies set by the backend — the frontend never touches the token directly; `AuthContext`/`useAuth` (`src/auth/`) hydrate the current user by calling `/auth/me` on load. `RequireAuth` (`src/components/auth/`) wraps the whole app shell: every page except `/`, `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy`, `/terms`, `/about` and the 404 page needs a login, and login returns to the page first asked for.

Google sign-in needs a real `VITE_GOOGLE_CLIENT_ID` (see below) and a secure origin (https, or `localhost`/`127.0.0.1`) — otherwise the button and its "or continue with" divider are hidden. The button posts Google's ID token to the backend's `POST /v1/auth/google`.

Registering (form or Google) needs the "I agree to the Terms of use and Privacy policy" checkbox (`acceptTerms: true`); a Google login with no account yet gets `TERMS_REQUIRED` and is told to register.

Profile editing (name/email/affiliation/password) lives on `/account`, not `/settings` — `/settings` is appearance-only (theme). Both are reachable from the avatar menu in the top bar.

## Design System

The app shell (sidebar, top bar, avatar menu) and the Search/Paper/Account/Settings pages follow a token-based design system ported from an external design-handoff mockup (not part of this repo): colors/spacing/typography as CSS custom properties in `src/App.css` (`--bg`, `--panel`, `--primary`, `--c1`…`--c5` for field colors, etc.), plus shared component classes in `src/styles/ui-kit.css` (`uiCard`, `uiBtn`, `uiTag`, `uiInput`, skeleton/progress loading states). `--app-*` variables are aliases of the same tokens; use the plain names in new code.

Theme is three-way (Dark / Light / System), set on `/settings`, persisted to `localStorage`, and applied via `data-theme` on `<html>` (removed entirely for "System", which falls back to `prefers-color-scheme`). The top-bar switch (also on the auth pages) flips between Light and Dark; "System" is restored from `/settings`.

Shared UI feedback: `useToast().show(message, { tone, action })` (`src/components/common/ToastProvider.tsx`, mounted in `App.tsx`) for short confirmations such as "Changes saved."; with an `action` (e.g. Undo) the toast stays 6 s. Deleting a research has no confirm dialog: it leaves the page, hides the research from the list and shows "Research deleted." with Undo; the `DELETE` is sent only when the toast runs out (closing the tab before then keeps the research). **Ctrl+K / ⌘K** (or the "Jump to…" button in the top bar) opens a command menu (`src/components/command/`): pages, actions (toggle theme, new search) and, from 2 typed characters, live papers/authors/institutions. The sidebar and the command menu share one page list (`src/components/layout/navItems.ts`). the browser tab title follows the top-bar page name, and detail pages use the paper/author/institution name (`src/lib/useDocumentTitle.ts`).

## Environment Variables

Copy `.env.example` to `.env` and fill in:

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL for the Vite dev server (`http://127.0.0.1:3000/v1`); the Docker build overrides it with `/v1` |
| `VITE_MAPTILER_KEY` | MapTiler API key — free at [maptiler.com](https://maptiler.com) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID for Sign in with Google (Identity Services ID-token flow, no client secret) — see `.env.example` for how to create one. Empty or a placeholder (`your-client-id…`, `not-configured…`) hides the Google button |

All three are baked into the bundle at build time. For the Docker image, `docker-compose.yml` passes `VITE_MAPTILER_KEY` and `VITE_GOOGLE_CLIENT_ID` as build args read from this folder's `.env` (compose variable substitution), so rebuild the image after changing them. With a plain `docker build`, pass them yourself: `--build-arg VITE_MAPTILER_KEY=... --build-arg VITE_GOOGLE_CLIENT_ID=...`.

## Routes

| Path | Page | Description |
|---|---|---|
| `/` | `HomePage` | Login / register (optional name) |
| `/forgot-password` | `ForgotPasswordPage` | Request a password-reset link |
| `/reset-password` | `ResetPasswordPage` | Set a new password from a reset link (`?token=`) |
| `/verify-email` | `VerifyEmailPage` | Confirm the email from the registration link (`?token=`), then sign in |
| `/privacy`, `/terms`, `/about` | `pages/legal/` | Public privacy policy, terms of use, contact and data credits; operator details in `src/legal/site.ts`. Linked from the auth pages and the sidebar footer |
| `/explore` | `ExplorePage` | Overview cards for all modules |
| `/search` | `SearchPage` | Paper search: query/field/sort toolbar (sort-direction button on all three lists), domain/year/OA filters, CSV export, sortable table |
| `/paper/:id` | `PaperPage` | Single paper detail (type/domain/field tags, stats, topics, sortable authors, institutions) |
| `/authors` | `AuthorsPage` | Author list, searchable/sortable (papers/citations/name), row selection to add to a research |
| `/author/:authorId` | `AuthorPage` | Single author detail with sortable publication list (year/citations/title) |
| `/institutions` | `InstitutionsPage` | Institution list, searchable/sortable (works/citations/name), row selection to add to a research |
| `/institution/:institutionId` | `InstitutionPage` | Single institution detail — separate sortable Works and Authors lists |
| `/graph` | `GraphPage` | Chart gallery overview |
| `/graph/:chartId` | `SingleChartPage` | Full-screen individual chart |
| `/globe` | `GlobePage` | Zoomable vector globe — see note below |
| `/research` | `ResearchListPage` | My research workspaces; create one (name + optional pool filters) |
| `/research/:researchId` | `ResearchPage` | One research: charts, papers (pool filters), saved authors/institutions with notes, map, notes (`?tab=`) |
| `/explore-net` | `ExploreNetPage` | Citation network graph |
| `/settings` | `SettingsPage` | Appearance/theme only |
| `/account` | `AccountPage` | Personal details, password, "Download my data" (`GET /users/me/export` → `insyx-data.json`), sessions, account deletion |
| `*` | `NotFoundPage` | 404 |

> **Charts (`src/charts/`)**: `chartList.ts` is the registry (order = priority; topic trends
> first), `useWorksStats.ts` fetches only the series a chart needs, and
> `buildChartOption.ts` builds every ECharts option from one 8-colour palette plus a
> single-hue blue ramp for magnitudes (light and dark variants). There is no "papers by
> field" chart: the corpus has one field, so type is the category charts split by. Long category lists fold into an "Other (n)" bar, the current
> (incomplete) year is shaded, and years with too few papers are left out of
> ratio charts. Charts, search and research pools share the same filters, kept in the
> URL: years, domain, field and "Scholarly works only" (`scholarly=true`, hides
> datasets/specimen records; off by default).

> **Globe (`MapGlobe.tsx`, `institutionLayers.ts`, `arcLayers.ts`)**: 3D mode
> shows each institution as a pillar: height from works, color from papers and
> authors (log scale). All institutions load once (`/works/institutions/map`,
> ranked biggest first); the GPU shows the top `rank`s for the zoom and fades the
> rest in as you zoom, with labels for the biggest. Institutions at the same
> coordinates are packed in hexagonal rings around the biggest. From zoom 8 the
> globe turns into a flat map (switched by zoom in `MapGlobe.tsx`), from zoom 11
> the basemap's campus areas and from zoom 14 its 3D buildings appear. 2D mode
> shows dots. Bottom-right toggles (stacked upward): institutions, country
> shading (paper count per country, `/works/institutions/by-country`, off by
> default, both projections) and collaboration arcs (top 30 country pairs,
> filterable by country), drawn as 3D arcs by deck.gl. Hover shows a tooltip;
> clicking an institution opens the explorer panel (`GlobePanel.tsx`), shows its
> partner arcs and outlines its city from zoom 8 (`cityBorder.ts`, looked up once
> per selection in OpenStreetMap Nominatim, at most 1 request/second per its usage policy,
> which `security-headers.conf` allows). Both maps keep MapLibre's attribution
> control (© MapTiler © OpenStreetMap contributors) visible.
> maplibre-gl's tile worker also needed two build-time
> fixes to load at all under Vite/nginx — see `scripts/copy-maplibre-worker.mjs`
> and the `.mjs` MIME-type block in `nginx.conf`.

## Project Structure

```text
insyx-frontend/
├── src/
│   ├── App.tsx, main.tsx, App.css   # routes, app bootstrap, design tokens + breakpoints
│   ├── api/          # client.ts (axios, cookies, silent refresh), works.ts, research.ts, auth.ts
│   ├── auth/         # AuthProvider (hydrates via /auth/me), useAuth, afterLoginPath
│   ├── legal/        # site.ts (operator, contact, legal date), LegalLinks footer
│   ├── charts/       # chartList (registry), buildChartOption, useWorksStats, useChartFilters, chartSelection
│   ├── components/
│   │   ├── auth/     # RequireAuth, GoogleSignInButton
│   │   ├── charts/   # GraphPreview, ChartStatus
│   │   ├── command/  # CommandMenu (Ctrl+K)
│   │   ├── common/   # BackLink, Pagination, SortableTh, Skeletons, ErrorBoundary, row selection, …
│   │   ├── globe/    # MapGlobe (MapLibre), institution/arc/city layers, GlobePanel, choropleth, globeViewStore
│   │   ├── layout/   # AppShell, Navbar, Sidebar, navItems, AvatarMenu, ThemeToggle
│   │   ├── network/  # NetPreview
│   │   ├── research/ # AddToResearchButton, PoolFiltersEditor, ResearchMap
│   │   └── search/   # SearchPreview
│   ├── pages/        # one folder per route: home (auth pages), explore, search, paper, authors,
│   │                 # institutions, charts, globe, network, research, settings, account, legal, not-found
│   ├── lib/          # queryPersist (React Query cache in IndexedDB)
│   ├── styles/       # ui-kit.css (uiCard, uiBtn, uiTag, …)
│   ├── theme/        # Dark/Light/System theme provider
│   ├── utils/        # authorNames, bibtex, doi, fieldColor, multiSort, pageSize, urlSync
│   └── test/         # Vitest + jest-dom setup
├── scripts/copy-maplibre-worker.mjs  # predev/prebuild: copies maplibre-gl's worker into public/vendor/
├── public/robots.txt             # allows the public pages, disallows the logged-in app routes
├── public/og-image.png           # 1200×630 link preview (og:image in index.html; make it absolute once the domain is known)
├── nginx.conf, Dockerfile, docker-compose.yml, .env.example
└── package.json
```

## Run Without Docker

```bash
npm install
npm run dev       # dev server at http://127.0.0.1:5173
npm run build     # production build into dist/
npm run preview   # preview production build locally
npm test          # run unit tests once
npm run test:watch  # unit tests in watch mode
npm run test:cov  # unit tests + coverage report (coverage/); fails under the thresholds in vite.config.ts, as CI does
```

## Run With Docker

```bash
docker compose up --build frontend
```

Frontend served at `http://127.0.0.1:8081`. Start the backend container first: its compose file creates the `insyx` Docker network this one joins, and this container's nginx forwards `/v1/...` to it there (the Docker image is built with `VITE_API_BASE_URL=/v1`). For a server deployment see `insyx-backend/README.md`, "Deploy to a Server". Use `127.0.0.1`, not `localhost` — on this project's Windows/Docker Desktop setup, `localhost` can resolve to `::1` and reset the connection.

To rebuild without cache:

```bash
docker compose build --no-cache
docker compose up -d
```

```bash
docker compose down
```

## CI and Releases

CI (`.github/workflows/ci-cd.yml`) runs on every push/PR to `main`: `npm audit --omit=dev --audit-level=high`, a licence check (production deps must have a permissive licence), a gitleaks scan of the git history for committed secrets, lint, unit tests with the coverage gate, the build and the Docker image build. The deploy job's health check requests `/v1/works/health` through nginx, so it proves the frontend reaches the API. Dependency updates are done by hand; GitHub Dependabot alerts (no automatic PRs) flag vulnerable packages.

The version lives in `package.json` (SemVer, bumped per thesis milestone: `0.2.0` = DP2). Push a matching tag (`git tag v0.2.0 && git push origin v0.2.0`) on a commit that passed CI; `.github/workflows/release.yml` checks the tag matches `package.json` and creates a GitHub release with generated notes and the source ZIP.

## End-to-End Tests

`e2e/smoke.e2e.ts` (Playwright, Chromium) logs in, searches, opens a paper, adds it to a new research and deletes that research again, then checks that the globe and graph pages render, with no console errors. `e2e/a11y.e2e.ts` runs axe (WCAG 2 A + AA) on the login, search, paper, globe, graph, research, account and settings pages and the open command menu, in both light and dark theme, and fails on any violation (only Google's sign-in iframe is excluded). It runs against the running Docker stack (frontend, backend, insyx-database with Trino), so it is not part of CI.

```bash
npx playwright install chromium   # once
E2E_EMAIL=you@example.com E2E_PASSWORD=... npm run test:e2e
```

Credentials come only from `E2E_EMAIL`/`E2E_PASSWORD` (a verified account); without them the test is skipped. `E2E_BASE_URL` overrides the target (default `http://127.0.0.1:8081`). A cold Trino can make the first run take a few minutes. Report: `npx playwright show-report playwright-report`.
