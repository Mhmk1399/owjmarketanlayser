import { timingSafeEqual } from "node:crypto";

export const DIVAR_ACCOUNTS_PATH = "/api/admin/divar-pool";
export const KASHANO_CATALOG_PATH = "/api/admin/kashano";
export const isKashanoPath = path => path === KASHANO_CATALOG_PATH || path.startsWith(KASHANO_CATALOG_PATH + "/");
export const isCatalogPath = path => path === "/api/catalog" || path.startsWith("/api/catalog/");
export const SMS_WEBHOOK_PATH = "/api/sms-webhook";

const ROLE_RANK = Object.freeze({ consultant: 1, analyst: 2, administrator: 3 });

const ADMIN_MUTATIONS = [
  ["POST", /^\/model-versions\/[A-Za-z0-9_-]+\/promote$/],
  ["POST", /^\/model-versions\/rollback$/],
];

const OPERATOR_MUTATIONS = [
  ["POST", /^\/crawl$/],
  ["POST", /^\/area-crawl-jobs$/],
  ["POST", /^\/listings\/[A-Za-z0-9_-]+\/(?:refetch|nearby-places)$/],
  ["POST", /^\/scoring-scenarios$/],
  ["PUT", /^\/scoring-scenarios\/[A-Za-z0-9_-]+$/],
];

const CONSULTANT_OPERATIONS = [
  ["POST", /^\/buyer-matches\/search$/],
  ["POST", /^\/ai\/voice\/(?:catalog-filters|speech)$/],
];

const ANALYST_OPERATIONS = [
  ["GET", /^\/(?:dashboard|score-analytics-data|score-workshop-data)$/],
  ["GET", /^\/(?:model-versions|training-runs|model-drift|scoring-scenarios|scoring-report)$/],
  ["GET", /^\/scoring-scenarios\/[A-Za-z0-9_-]+\/scores$/],
  ["GET", /^\/listings\/[A-Za-z0-9_-]+\/(?:score-history|scenario-scores|history|analysis)$/],
  ["GET", /^\/(?:crawl|crawl-runs|crawl-coverage|collection-summary|areas|recommendations|analytics|events)$/],
  ["GET", /^\/area-crawl-jobs\/[A-Za-z0-9-]+$/],
  ["GET", /^\/(?:areas|locations)(?:\/[^/]+)?$/],
  ["GET", /^\/$/],
  ["GET", /^\/(?:score-analytics|score-workshop|catalog|buyer-matching)$/],
  ["GET", /^\/explore(?:\/[a-z0-9-]+)?$/i],
  ["GET", /^\/listing\/[A-Za-z0-9_-]+$/],
];

export const PUBLIC_DASHBOARD_FILE = /^\/(?:market-sw\.js|market\.webmanifest|favicon\.ico|assets\/(?:[A-Za-z0-9_.-]+|owj-market-v1\/[A-Za-z0-9_-]+\.png))$/;

const PUBLIC_OPERATIONS = [
  ["POST", /^\/api\/sms-webhook$/],
  ["GET", /^\/health$/],
  ["GET", /^\/ready$/],
  ["GET", /^\/(?:map-config|listing-facets)$/],
  ["GET", /^\/ai\/voice\/status$/],
  ["GET", /^\/buyer-matches\/options$/],
  ["GET", /^\/scores$/],
  ["GET", /^\/score-details\/[A-Za-z0-9_-]+$/],
  ["GET", /^\/listings$/],
  ["GET", /^\/listings\/[A-Za-z0-9_-]+$/],
  ["GET", /^\/schemas\/(?:public-listing|scoring-ready|scored-listings|buyer-match-request)$/],
  ["GET", PUBLIC_DASHBOARD_FILE],
  ["HEAD", PUBLIC_DASHBOARD_FILE],
];

function matches(entries, method, pathname) {
  return entries.some(([candidateMethod, pattern]) => candidateMethod === method && pattern.test(pathname));
}

export function classifyAnalyticsRequest(method, pathname, { accept = "" } = {}) {
  if (pathname === SMS_WEBHOOK_PATH) {
    return { audience: "public", role: "public" }; // <-- ADD THIS
  }
  if (pathname === DIVAR_ACCOUNTS_PATH || isKashanoPath(pathname) ||
      pathname === "/data-quality-data" || pathname === "/data-quality") {
    return { audience: "web-admin", role: "administrator", requiredScope: "analytics:admin" };
  }
  if (isCatalogPath(pathname) || /^\/score-details\/p_[a-f0-9]{24}$/.test(pathname)) {
    return { audience: "web-staff", role: "consultant", requiredScope: "analytics:catalog" };
  }
  if (pathname.startsWith("/internal/v1/")) return { audience: "service", role: "web-market-read" };
  if (method === "POST" && (pathname === "/listing-assignments/summary" || pathname === "/listing-assignments/assign")) {
    return { audience: "web-staff", role: "consultant", requiredScope: "analytics:catalog" };
  }
  if (matches(ADMIN_MUTATIONS, method, pathname)) return { audience: "human", role: "administrator", requiredScope: "analytics:admin", forceFresh: true };
  if (matches(OPERATOR_MUTATIONS, method, pathname)) return { audience: "human", role: "administrator", requiredScope: "analytics:operate", forceFresh: true };
  if (matches(CONSULTANT_OPERATIONS, method, pathname)) return { audience: "human", role: "consultant", requiredScope: "analytics:read" };
  if (matches(ANALYST_OPERATIONS, method, pathname)) return { audience: "human", role: "analyst", requiredScope: "analytics:read" };
  if (matches(PUBLIC_OPERATIONS, method, pathname)) return { audience: "public", role: "public" };
  // New or misspelled routes never become public by omission. Unknown reads
  // require analyst access and unknown non-reads require administrator access;
  // the HTTP router will still return 404 after successful authorization.
  return {
    audience: "human",
    role: method === "GET" || method === "HEAD" ? "analyst" : "administrator",
    requiredScope: method === "GET" || method === "HEAD" ? "analytics:read" : "analytics:admin",
    forceFresh: method !== "GET" && method !== "HEAD",
  };
}

function bearerToken(header) {
  const match = /^Bearer\s+([^\s]+)$/i.exec(String(header || ""));
  return match?.[1] || null;
}

function tokensEqual(left, right) {
  if (!left || !right) return false;
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

function authenticateHuman(token, security = {}) {
  const candidates = [
    ["administrator", security.operatorToken],
    ["analyst", security.analystToken],
    ["consultant", security.consultantToken],
  ];
  return candidates.find(([, configured]) => tokensEqual(token, configured))?.[0] || null;
}

export function authorizeAnalyticsRequest(request, pathname, security = {}) {
  const classification = classifyAnalyticsRequest(request.method, pathname, {
    accept: request.headers.accept,
  });
  if (classification.audience === "public") return { ok: true, classification, principal: "public" };
  if (["web-staff", "web-admin"].includes(classification.audience)) return { ok: false, status: 401, error: "session-required", classification };

  const token = bearerToken(request.headers.authorization);
  if (classification.audience === "service") {
    if (!security.webServiceToken) {
      return { ok: false, status: 503, error: "service-auth-not-configured", classification };
    }
    return tokensEqual(token, security.webServiceToken)
      ? { ok: true, classification, principal: "web-service" }
      : { ok: false, status: 401, error: "unauthorized", classification };
  }

  const configured = security.operatorToken || security.analystToken || security.consultantToken;
  if (!configured) return { ok: false, status: 503, error: "operator-auth-not-configured", classification };
  const actualRole = authenticateHuman(token, security);
  if (!actualRole) return { ok: false, status: 401, error: "unauthorized", classification };
  if (ROLE_RANK[actualRole] < ROLE_RANK[classification.role]) {
    return { ok: false, status: 403, error: "forbidden", classification, principal: actualRole };
  }
  return { ok: true, classification, principal: actualRole };
}

export async function authorizeAnalyticsRequestWithIdentity(request, pathname, security = {}, identityAdapter = null, requestId = null) {
  const classification = classifyAnalyticsRequest(request.method, pathname, { accept: request.headers.accept });
  if (["web-staff", "web-admin"].includes(classification.audience) && identityAdapter?.enabled) {
    const result = await identityAdapter.authenticate(request, { requiredScope: classification.requiredScope, requestId });
    return { ...result, classification };
  }
  if (classification.audience !== "human") return authorizeAnalyticsRequest(request, pathname, security);

  const legacy = security.legacyHumanTokensEnabled !== false
    ? authorizeAnalyticsRequest(request, pathname, security)
    : { ok: false, status: 401, error: "unauthorized", classification };
  if (legacy.ok || bearerToken(request.headers.authorization)) return legacy;
  if (!identityAdapter?.enabled) return legacy;
  const result = await identityAdapter.authenticate(request, {
    requiredScope: classification.requiredScope || "analytics:read",
    forceFresh: Boolean(classification.forceFresh),
    requestId,
  });
  return { ...result, classification };
}

export function validateCredentialConfiguration(security = {}, { crawlerControlToken = null } = {}) {
  const entries = [
    ["ANALYTICS_OPERATOR_TOKEN", security.operatorToken],
    ["ANALYTICS_ANALYST_TOKEN", security.analystToken],
    ["ANALYTICS_CONSULTANT_TOKEN", security.consultantToken],
    ["ANALYTICS_WEB_SERVICE_TOKEN", security.webServiceToken],
    ["ANALYTICS_TO_WEB_SERVICE_TOKEN", security.analyticsToWebServiceToken],
    ["ANALYTICS_CRAWLER_CONTROL_TOKEN", crawlerControlToken],
  ].filter(([, value]) => value);
  for (const [name, value] of entries) {
    if (String(value).length < 32) throw new Error(`${name} must contain at least 32 characters`);
  }
  const unique = new Set(entries.map(([, value]) => value));
  if (unique.size !== entries.length) throw new Error("Analytics credentials must be distinct by purpose");
}

export const AUTHORIZATION_MATRIX = Object.freeze({
  public: "Public health/readiness, bounded listing reads, facets, schemas, static assets, and capability status",
  consultant: "Buyer matching and AI voice transformations",
  analyst: "Operational dashboard data, diagnostics, crawl state, history, and scoring analysis",
  operator: "Fresh Web authorization with analytics:operate for crawler, refetch/enrichment, and scenario writes",
  administrator: "Fresh Web authorization with analytics:admin for model lifecycle and unknown mutations",
  service: "Versioned internal Web-to-Analytics market-read contracts",
});
