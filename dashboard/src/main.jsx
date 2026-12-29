import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import AuthGate, { KASHANO_ROUTE, LISTING_ROUTE, useAnalyticsSession } from "./AuthGate.jsx";
import "./typography.css";
import "./styles.css";
import "./mobileLayout.css";
import { useMarketViewport } from "./useMarketViewport.js";

const AnalyticsDashboard = lazy(() => import("./AnalyticsDashboard.jsx"));
const ScoringAnalyticsPage = lazy(() => import("./ScoringAnalyticsPage.jsx"));
const ScoringWorkshopPage = lazy(() => import("./ScoringWorkshopPage.jsx"));
const DivarPoolAdmin = lazy(() => import("./DivarPoolAdmin.jsx"));
const ListingsPage = lazy(() => import("./ListingsPage.jsx"));
const KashanoPage = lazy(() => import("./KashanoPage.jsx"));
const SavedListingDetailPage = lazy(() => import("./SavedListingDetailPage.jsx"));
const DataQualityPage = lazy(() => import("./DataQualityPage.jsx"));

function AppRouter() {
  useMarketViewport();
  const { catalogOnly, isSuperadmin } = useAnalyticsSession();
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  const listing = path.match(LISTING_ROUTE);
  if (listing) return <SavedListingDetailPage key={listing[1]} token={listing[1]} />;
  if (isSuperadmin) {
    const kashano = path.match(KASHANO_ROUTE);
    if (kashano) return <KashanoPage leadId={kashano[1] ?? null} />;
    if (path === "/data-quality") return <DataQualityPage />;
    if (path === "/catalog" && new URLSearchParams(window.location.search).get("tab") === "numbers") {
      return <DivarPoolAdmin />;
    }
  }
  if (catalogOnly || path === "/catalog") return <ListingsPage />;
  if (path === "/score-analytics") return <ScoringAnalyticsPage />;
  if (path === "/score-workshop") return <ScoringWorkshopPage />;
  return <AnalyticsDashboard />;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthGate>
      <Suspense fallback={<main dir="rtl" role="status" aria-live="polite"><p>در حال بارگذاری…</p></main>}>
        <AppRouter />
      </Suspense>
    </AuthGate>
  </StrictMode>,
);
