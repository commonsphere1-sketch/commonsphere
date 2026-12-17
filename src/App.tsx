import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DashboardLayout } from "./components/DashboardLayout";
import { NotesProvider } from "./contexts/NotesContext";

/* ─── Eager (small / always needed) ────────────────────────── */
import { DashboardPage } from "./pages/DashboardPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SiteLoading } from "./components/SiteLoading";

/* ─── Lazy (large or rarely-visited on first load) ─────────── */
const StatesPage = lazy(() =>
  import("./pages/StatesPage").then((m) => ({ default: m.StatesPage })),
);
const CountriesPage = lazy(() =>
  import("./pages/CountriesPage").then((m) => ({ default: m.CountriesPage })),
);
const CitiesPage = lazy(() =>
  import("./pages/CitiesPage").then((m) => ({ default: m.CitiesPage })),
);
const EconomiesPage = lazy(() =>
  import("./pages/EconomiesPage").then((m) => ({ default: m.EconomiesPage })),
);
const NewsPage = lazy(() =>
  import("./pages/NewsPage").then((m) => ({ default: m.NewsPage })),
);
const NotesPage = lazy(() =>
  import("./pages/NotesPage").then((m) => ({ default: m.NotesPage })),
);
const ComparisonsPage = lazy(() =>
  import("./pages/ComparisonsPage").then((m) => ({
    default: m.ComparisonsPage,
  })),
);
const MembershipsPage = lazy(() =>
  import("./pages/MembershipsPage").then((m) => ({
    default: m.MembershipsPage,
  })),
);
const AuthCallbackPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.AuthCallbackPage })),
);
const ResetPasswordPage = lazy(() =>
  import("./pages/AuthPages").then((m) => ({ default: m.ResetPasswordPage })),
);
const EduSignInPage = lazy(() =>
  import("./pages/EduSignInPage").then((m) => ({ default: m.EduSignInPage })),
);
const PolicyPage = lazy(() =>
  import("./pages/countiresPolicyPage").then((m) => ({
    default: m.PolicyPage,
  })),
);
const WorldMapsPage = lazy(() =>
  import("./pages/WorldMapsPage").then((m) => ({ default: m.WorldMapsPage })),
);
const LegalPage = lazy(() =>
  import("./pages/LegalPage").then((m) => ({ default: m.LegalPage })),
);
const AboutPage = lazy(() =>
  import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })),
);
const SubnationsPage = lazy(() =>
  import("./pages/SubnationsPage").then((m) => ({ default: m.SubnationsPage })),
);
const WorldviewPage = lazy(() =>
  import("./pages/WorldviewPage").then((m) => ({ default: m.WorldviewPage })),
);
const RankingsPage = lazy(() =>
  import("./pages/RankingsPage").then((m) => ({ default: m.RankingsPage })),
);
const GlobalIndexesPage = lazy(() =>
  import("./pages/GlobalIndexesPage").then((m) => ({
    default: m.GlobalIndexesPage,
  })),
);
// WorldLeadersPage fetches a 3MB TopoJSON file — keep lazy to avoid stalling the bundler
const ElectionsPage = lazy(() => import("./pages/ElectionsPage"));
const WorldLeadersPage = lazy(() =>
  import("./pages/WorldleadersPage").then((m) => ({
    default: m.WorldLeadersPage,
  })),
);

/** While a page's code is fetched: the site's globe and track, as every loading panel has them. */
function PageFallback() {
  return <SiteLoading size="page" label="Loading the page" />;
}

export default function App() {
  return (
    <BrowserRouter>
      <NotesProvider>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            {/* Membership now opens inside the dashboard, beside the other Account pages; its old address lands there. */}
            <Route path="/membership" element={<Navigate to="/dashboard/membership" replace />} />
            <Route path="/edu" element={<EduSignInPage />} />
            {/* Where auth emails link back to, inside the usual chrome. */}
            <Route element={<DashboardLayout />}>
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/auth/reset" element={<ResetPasswordPage />} />
            </Route>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="news" element={<NewsPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="states" element={<StatesPage />} />
              <Route path="countries" element={<CountriesPage />} />
              <Route path="subnations" element={<SubnationsPage />} />
              <Route path="cities" element={<CitiesPage />} />
              <Route path="economies" element={<EconomiesPage />} />
              <Route path="policy" element={<PolicyPage />} />
              <Route path="world-leaders" element={<WorldLeadersPage />} />
              {/* Each country's elections, governments and regimes on a timeline, as asked. */}
              <Route path="elections" element={<ElectionsPage />} />
              {/* The page was reachable at /worldmap before it was renamed;
                  redirect so existing links and bookmarks still land on it
                  rather than being swallowed by the catch-all below. */}
              <Route
                path="worldmap"
                element={<Navigate to="/dashboard/world-leaders" replace />}
              />
              <Route path="comparisons" element={<ComparisonsPage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="legal" element={<LegalPage />} />
              <Route path="membership" element={<MembershipsPage />} />
              {/* Banners booked by candidates, nonprofits and outreach initiatives, as asked: a tab of the Membership page, beside Edu / Students. */}
              <Route path="advertise" element={<Navigate to="/dashboard/membership?tab=advertise" replace />} />
              <Route path="maps" element={<WorldMapsPage />} />
              {/* The Climate and Crime pages were taken off the site, as asked (pages/PlanetaryBoundariesPage is kept unmounted; the
                  Crime page's file was deleted, as asked): a link to either lands on the Dashboard. News and My Notes took their places
                  in the side menu. */}
              <Route path="planetary-boundaries" element={<Navigate to="/dashboard" replace />} />
              <Route path="worldview" element={<WorldviewPage />} />
              {/* The Developments page was taken off, as asked (pages/TrendsPage, kept unmounted): a link to it lands on the Dashboard. */}
              <Route path="trends" element={<Navigate to="/dashboard" replace />} />
              <Route path="crime" element={<Navigate to="/dashboard" replace />} />
              <Route path="rankings" element={<RankingsPage />} />
              <Route path="indexes" element={<GlobalIndexesPage />} />
              {/* Catch-all: redirect unknown dashboard routes to /dashboard */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
            {/* Top-level catch-all: unknown paths fall back to the dashboard
                instead of rendering a blank page */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </NotesProvider>
    </BrowserRouter>
  );
}
