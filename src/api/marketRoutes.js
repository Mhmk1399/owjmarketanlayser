// Web calls this surface on the private network. Only these method/path
// pairs may share a handler with the retiring browser API.
export const MARKET_PREFIX = "/internal/v1/market";
export const isMarketPath = path => path === MARKET_PREFIX || path.startsWith(MARKET_PREFIX + "/");

const parameters = {
  ":token": /^[A-Za-z0-9_-]{1,200}$/,
  ":id": /^[A-Za-z0-9_-]{1,192}$/,
  ":job": /^[A-Za-z0-9-]{1,100}$/,
  ":index": /^(?:0|[1-9]\d?)$/,
  ":slug": /^[a-z0-9-]{1,120}$/i,
};

function routes(scope, method, ...paths) {
  return paths.map(path => ({
    method, path, requiredScope: "analytics:" + scope, parts: path.split("/"),
  }));
}

export const marketRoutes = [
  ...routes("catalog", "POST", "/listing-assignments/summary", "/listing-assignments/assign"),
  ...routes("catalog", "GET",
    "/catalog", "/catalog/districts", "/catalog/facets", "/catalog/:token", "/scoring-scenarios/options",
    "/catalog/:token/photos/:index", "/catalog/:token/history", "/map-config", "/score-details/:token"),
  ...routes("read", "GET",
    "/catalog/:token/matches", "/dashboard", "/locations", "/locations/:slug", "/scores",
    "/score-analytics-data", "/scoring-report", "/scoring-scenarios", "/scoring-scenarios/:id/scores",
    "/listings/:token/scenario-scores", "/listings/:token/score-history", "/listings/:token/analysis",
    "/ai/voice/status"),
  ...routes("read", "POST", "/ai/voice/catalog-filters", "/ai/voice/speech"),
  ...routes("operate", "GET",
    "/health", "/ready", "/score-workshop-data", "/model-versions", "/training-runs", "/model-drift",
    "/crawl", "/crawl-runs", "/crawl-coverage", "/collection-summary", "/area-crawl-jobs/:job"),
  ...routes("operate", "POST", "/crawl", "/area-crawl-jobs", "/scoring-scenarios", "/scoring-scenarios/preview"),
  ...routes("operate", "PUT", "/scoring-scenarios/:id"),
  ...routes("admin", "GET", "/admin/kashano", "/admin/kashano/:id", "/admin/kashano-status",
    "/admin/divar-pool", "/admin/quality", "/admin/kashano-token", "/data-quality-data", "/events"),
  ...routes("admin", "POST", "/admin/kashano-token", "/admin/divar-pool", "/admin/divar-pool/contact", "/model-versions/:id/promote",
    "/model-versions/rollback", "/listings/:token/refetch", "/listings/:token/nearby-places"),
  ...routes("admin", "DELETE", "/admin/divar-pool"),
];

export function resolveMarketRoute(method, pathname) {
  if (!isMarketPath(pathname)) return null;
  const path = pathname.slice(MARKET_PREFIX.length);
  const parts = path.split("/");
  for (const route of marketRoutes) {
    if (method !== route.method || route.parts.length !== parts.length) continue;
    if (!route.parts.every((part, i) => part.startsWith(":")
      ? parameters[part].test(parts[i]) : part === parts[i])) continue;
    const token = parts[route.parts.indexOf(":token")];
    const target = ["catalog", "admin"].includes(parts[1]) ? "/api" + path : path;
    return { path: route.path, target, requiredScope: route.requiredScope, token };
  }
  return null;
}

// Several older handlers include upstream exception text in their errors.
// Only send known machine-readable codes and the correlation ID to Web.
const errors = new Set([
  "invalid-token-input", "token-store-unavailable",
  "unauthorized", "invalid-delegation", "forbidden", "identity-provider-not-configured",
  "identity-provider-unavailable", "service-auth-not-configured", "not-found", "invalid-region", "invalid-provider",
  "invalid-history-date", "listing-not-found", "photo-not-found", "mongodb-required", "staging-unavailable",
  "invalid-area-id", "area-job-not-found", "area-not-found", "full-crawl-running", "crawler-busy",
  "platform-cooldown", "area-job-cooldown", "scenario-not-found", "scores-not-generated",
  "scored-listing-not-found", "json-required", "invalid-body", "invalid-phone", "account-not-found",
  "already-registered", "response-too-large", "listing-refetch-failed", "nearby-place-lookup-failed",
  "location-not-found", "neshan-services-not-configured", "invalid-coordinates", "listing-changed",
  "unsupported-audio", "invalid-speech-text",
  "invalid-scenario-name", "invalid-scenario-config", "invalid-scenario-neighborhoods", "invalid-scenario-thresholds",
  "invalid-search-range", "audio-required", "audio-too-large",
  "divar-pool-not-configured", "invalid-listing-tokens", "invalid-verification-code", "verification-expired", "private-contact-not-connected",
  "divar-captcha-required", "divar-access-blocked", "divar-login-rejected", "session-expired",
]);

export function marketError(status, value, requestId) {
  const code = value?.error ?? value?.reason;
  const fallback = { 400: "invalid-request", 401: "unauthorized", 403: "forbidden", 404: "not-found",
    409: "conflict", 413: "request-too-large", 415: "unsupported-media", 429: "rate-limited",
    502: "upstream-failed", 503: "service-unavailable" };
  return { error: errors.has(code) ? code : fallback[status] || "market-request-failed", requestId };
}
