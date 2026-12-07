import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import { ThemeProvider } from "./theme/ThemeContext";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./components/auth/RequireAuth";
import ErrorBoundary from "./components/common/ErrorBoundary";

// Every page is its own chunk, so the first load only carries the shell and the
// page being opened — not ECharts/echarts-gl/MapLibre for pages never visited.
// Routes inside AppShell suspend into its <Suspense> around <Outlet/>; the one
// around <Routes> below only catches the pages rendered outside the shell.
const HomePage = lazy(() => import("./pages/home/HomePage"));
const ForgotPasswordPage = lazy(() => import("./pages/home/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/home/ResetPasswordPage"));
const VerifyEmailPage = lazy(() => import("./pages/home/VerifyEmailPage"));
const ExplorePage = lazy(() => import("./pages/explore/ExplorePage"));
const SearchPage = lazy(() => import("./pages/search/SearchPage"));
const ExploreNetPage = lazy(() => import("./pages/network/ExploreNetPage"));
const GraphPage = lazy(() => import("./pages/charts/GraphPage"));
const SingleChartPage = lazy(() => import("./pages/charts/SingleChartPage"));
const PaperPage = lazy(() => import("./pages/paper/PaperPage"));
const AuthorsPage = lazy(() => import("./pages/authors/AuthorsPage"));
const AuthorPage = lazy(() => import("./pages/authors/AuthorPage"));
const InstitutionsPage = lazy(() => import("./pages/institutions/InstitutionsPage"));
const InstitutionPage = lazy(() => import("./pages/institutions/InstitutionPage"));
const GlobePage = lazy(() => import("./pages/globe/GlobePage"));
const ResearchListPage = lazy(() => import("./pages/research/ResearchListPage"));
const ResearchPage = lazy(() => import("./pages/research/ResearchPage"));
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));
const AccountPage = lazy(() => import("./pages/account/AccountPage"));
const NotFoundPage = lazy(() => import("./pages/not-found/NotFoundPage"));

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/explore-net" element={<ExploreNetPage />} />
                  <Route path="/graph" element={<GraphPage />} />
                  <Route path="/graph/:chartId" element={<SingleChartPage />} />
                  <Route path="/paper/:id" element={<PaperPage />} />
                  <Route path="/authors" element={<AuthorsPage />} />
                  <Route path="/author/:authorId" element={<AuthorPage />} />
                  <Route path="/institutions" element={<InstitutionsPage />} />
                  <Route path="/institution/:institutionId" element={<InstitutionPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/globe" element={<GlobePage />} />
                  <Route path="/research" element={<ResearchListPage />} />
                  <Route path="/research/:researchId" element={<ResearchPage />} />
                </Route>
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
