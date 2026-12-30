import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serviceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function integer(value, fallback, minimum, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed)
    ? Math.min(maximum, Math.max(minimum, parsed))
    : fallback;
}

function bool(value, fallback) {
  if (value === undefined) return fallback;
  return value === "true";
}

function list(value, fallback = []) {
  if (!value) return fallback;
  return [...new Set(String(value).split(",").map((item) => item.trim()).filter(Boolean))];
}

export const config = {
  serviceRoot,
  processRole: process.env.ANALYTICS_PROCESS_ROLE || "all",
  apiOnly: bool(process.env.ANALYTICS_API_ONLY, true),
  host: process.env.ANALYTICS_HOST || "127.0.0.1",
  port: integer(process.env.ANALYTICS_PORT, 4567, 1, 65535),
  mongoUri: process.env.MONGODB_URI || null,
  mongoDbName: process.env.MONGODB_DB_NAME || "owj_market_analytics",
  catalogExcludedListingTokens: list(process.env.CATALOG_EXCLUDED_LISTING_TOKENS),
  mongoAutoIndex: bool(process.env.MONGODB_AUTO_INDEX, false),
  mongoRetry: {
    attempts: integer(process.env.MONGODB_RETRY_ATTEMPTS, 5, 1, 20),
    baseDelayMs: integer(process.env.MONGODB_RETRY_BASE_DELAY_MS, 1_000, 100, 60_000),
    maxDelayMs: integer(process.env.MONGODB_RETRY_MAX_DELAY_MS, 30_000, 1_000, 300_000),
  },
  listingCache: {
    // The cache only feeds the legacy synchronous analytics/dashboard code.
    // Authoritative listing/search/detail reads remain MongoDB queries.
    apiLimit: integer(process.env.ANALYTICS_API_LISTING_CACHE_LIMIT, 5_000, 100, 25_000),
    crawlerLimit: integer(process.env.ANALYTICS_CRAWLER_LISTING_CACHE_LIMIT, 10_000, 100, 50_000),
  },
  neshanMapKey: process.env.NEXT_PUBLIC_NESHAN_MAP_KEY || null,
  // Service keys belong on the server. A public web-map key is intentionally
  // never reused for Nearby Search or Routing because Neshan scopes key types.
  neshanServiceKey: process.env.NESHAN_SERVICE_KEY || process.env.NESHAN_API_KEY || null,
  neshanNearbyRadiusMeters: integer(process.env.NESHAN_NEARBY_RADIUS_METERS, 1_500, 100, 10_000),
  neshanNearbyResultsPerLayer: integer(process.env.NESHAN_NEARBY_RESULTS_PER_LAYER, 8, 1, 20),
  openaiApiKey: process.env.OPENAI_API_KEY || null,
  openai: {
    transcriptionModel: process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-4o-mini-transcribe",
    filterModel: process.env.OPENAI_FILTER_MODEL || "gpt-5-mini",
    realtimeModel: process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1-mini",
    voice: process.env.OPENAI_VOICE || "marin",
    timeoutMs: integer(process.env.OPENAI_TIMEOUT_MS, 30_000, 5_000, 120_000),
    maxConcurrent: integer(process.env.OPENAI_MAX_CONCURRENT, 2, 1, 10),
  },
  autoCrawl: bool(process.env.ANALYTICS_AUTO_CRAWL, false),
  crawlIntervalMs: integer(
    process.env.ANALYTICS_CRAWL_INTERVAL_MS,
    21_600_000,
    60_000,
    604_800_000,
  ),
  crawlFailureRetryMs: integer(
    process.env.ANALYTICS_CRAWL_FAILURE_RETRY_MS,
    60_000,
    10_000,
    3_600_000,
  ),
  browser: {
    headless: bool(process.env.ANALYTICS_HEADLESS, true),
    navigationTimeoutMs: integer(
      process.env.ANALYTICS_NAVIGATION_TIMEOUT_MS,
      60_000,
      5_000,
      180_000,
    ),
  },
  crawl: {
    // This is a safety ceiling; normal queue size is area count multiplied by
    // listingsPerArea. Limit areas for quick development crawls.
    maxListings: integer(process.env.ANALYTICS_MAX_LISTINGS, 10_000, 1, 100_000),
    listingsPerArea: integer(
      process.env.ANALYTICS_LISTINGS_PER_AREA,
      15,
      1,
      100,
    ),
    targetedListingsPerArea: integer(
      process.env.ANALYTICS_TARGETED_LISTINGS_PER_AREA,
      15,
      1,
      30,
    ),
    targetedMaxRequests: integer(
      process.env.ANALYTICS_TARGETED_MAX_REQUESTS,
      50,
      10,
      100,
    ),
    targetedCooldownMs: integer(
      process.env.ANALYTICS_TARGETED_COOLDOWN_MS,
      1_800_000,
      60_000,
      86_400_000,
    ),
    targetedQueueLimit: integer(
      process.env.ANALYTICS_TARGETED_QUEUE_LIMIT,
      10,
      1,
      50,
    ),
    maxAreas: integer(process.env.ANALYTICS_MAX_AREAS, 0, 0, 10_000),
    detailConcurrency: integer(
      process.env.ANALYTICS_DETAIL_CONCURRENCY,
      3,
      1,
      8,
    ),
    publicRequestIntervalMs: integer(
      process.env.ANALYTICS_PUBLIC_REQUEST_INTERVAL_MS,
      2_000,
      250,
      60_000,
    ),
    maxSearchIterations: integer(
      process.env.ANALYTICS_MAX_SEARCH_ITERATIONS,
      150,
      1,
      1_000,
    ),
    maxSearchStalls: integer(
      process.env.ANALYTICS_MAX_SEARCH_STALLS,
      5,
      1,
      20,
    ),
    retryMaxAttempts: integer(process.env.ANALYTICS_RETRY_MAX_ATTEMPTS, 3, 1, 6),
    retryBaseDelayMs: integer(process.env.ANALYTICS_RETRY_BASE_DELAY_MS, 1_000, 100, 60_000),
    retryMaxDelayMs: integer(process.env.ANALYTICS_RETRY_MAX_DELAY_MS, 15_000, 500, 300_000),
    recoveryMaxItems: integer(process.env.ANALYTICS_RECOVERY_MAX_ITEMS, 100, 0, 10_000),
    recoveryAttempts: integer(process.env.ANALYTICS_RECOVERY_ATTEMPTS, 1, 0, 3),
    freshDetailHours: integer(process.env.ANALYTICS_FRESH_DETAIL_HOURS, 6, 1, 168),
    changedDetailHours: integer(process.env.ANALYTICS_CHANGED_DETAIL_HOURS, 2, 1, 48),
    staleDetailHours: integer(process.env.ANALYTICS_STALE_DETAIL_HOURS, 24, 1, 720),
    removalMissThreshold: integer(process.env.ANALYTICS_REMOVAL_MISS_THRESHOLD, 3, 2, 20),
    maxRequestsPerRun: integer(process.env.ANALYTICS_MAX_REQUESTS_PER_RUN, 15_000, 10, 100_000),
    maxRequestsPerMinute: integer(process.env.ANALYTICS_MAX_REQUESTS_PER_MINUTE, 35, 1, 120),
  },
  analytics: {
    minSpatialSample: integer(
      process.env.ANALYTICS_MIN_SPATIAL_SAMPLE ?? process.env.ANALYTICS_MIN_DISTRICT_SAMPLE,
      5,
      2,
      10_000,
    ),
    spatialCellSizeMeters: integer(
      process.env.ANALYTICS_SPATIAL_CELL_SIZE_METERS,
      1_000,
      250,
      10_000,
    ),
    minModelSample: integer(
      process.env.ANALYTICS_MIN_MODEL_SAMPLE,
      30,
      2,
      10_000,
    ),
  },
  scoring: {
    liveDebounceMs: integer(
      process.env.ANALYTICS_LIVE_SCORING_DEBOUNCE_MS,
      30_000,
      5_000,
      300_000,
    ),
    minimumIntervalMs: integer(
      process.env.ANALYTICS_LIVE_SCORING_MIN_INTERVAL_MS,
      900_000,
      30_000,
      86_400_000,
    ),
  },
  search: {
    maxCandidates: integer(process.env.ANALYTICS_SEARCH_MAX_CANDIDATES, 500, 50, 2_000),
    maxConcurrent: integer(process.env.ANALYTICS_SEARCH_MAX_CONCURRENT, 4, 1, 32),
    queryMaxTimeMs: integer(process.env.ANALYTICS_SEARCH_QUERY_MAX_TIME_MS, 2_000, 250, 10_000),
  },
  security: {
    // Temporary scoped bearer credentials protect privileged operations until
    // Web-issued identity verification is approved. They are not human login
    // credentials and must be distinct from crawler control authentication.
    operatorToken: process.env.ANALYTICS_OPERATOR_TOKEN || null,
    analystToken: process.env.ANALYTICS_ANALYST_TOKEN || null,
    consultantToken: process.env.ANALYTICS_CONSULTANT_TOKEN || null,
    webServiceToken: process.env.ANALYTICS_WEB_SERVICE_TOKEN || null,
    legacyHumanTokensEnabled: bool(process.env.ANALYTICS_LEGACY_HUMAN_TOKENS_ENABLED, true),
  },
  identity: {
    environment: process.env.NODE_ENV || "development",
    enabled: bool(process.env.ANALYTICS_WEB_IDENTITY_ENABLED, false),
    dashboardOrigin: process.env.ANALYTICS_DASHBOARD_ORIGIN || "http://analytics.owj.localhost",
    webAuthorizeUrl: process.env.ANALYTICS_WEB_AUTHORIZE_URL || null,
    webExchangeUrl: process.env.ANALYTICS_WEB_EXCHANGE_URL || null,
    webStatusUrl: process.env.ANALYTICS_WEB_STATUS_URL || null,
    serviceToken: process.env.ANALYTICS_TO_WEB_SERVICE_TOKEN || null,
    sessionSecret: process.env.ANALYTICS_SESSION_SECRET || null,
    allowedRedirectUris: list(process.env.ANALYTICS_ALLOWED_REDIRECT_URIS,
      ["http://analytics.owj.localhost/auth/callback"]),
    allowInsecureLocalCookie: bool(process.env.ANALYTICS_ALLOW_INSECURE_LOCAL_COOKIE, false),
    sessionLifetimeSeconds: integer(process.env.ANALYTICS_SESSION_LIFETIME_SECONDS, 3_600, 300, 28_800),
    stateLifetimeSeconds: integer(process.env.ANALYTICS_AUTH_STATE_LIFETIME_SECONDS, 120, 30, 300),
    timeoutMs: integer(process.env.ANALYTICS_WEB_IDENTITY_TIMEOUT_MS, 2_000, 250, 10_000),
  },
  divar: {
    enabled: bool(process.env.ANALYTICS_DIVAR_ENABLED, false),
    privateContactEnabled: bool(process.env.ANALYTICS_DIVAR_PRIVATE_CONTACT_ENABLED, false),
    clientId: process.env.ANALYTICS_DIVAR_CLIENT_ID || "",
    clientSecret: process.env.ANALYTICS_DIVAR_CLIENT_SECRET || "",
    apiKey: process.env.ANALYTICS_DIVAR_API_KEY || "",
    tokenKey: process.env.ANALYTICS_DIVAR_TOKEN_KEY || "",
  },
  paths: {
    data: path.join(serviceRoot, "data"),
    logs: path.join(serviceRoot, "logs"),
    listings: path.join(serviceRoot, "data", "listings.json"),
    listingRecords: path.join(serviceRoot, "data", "listings"),
    analytics: path.join(serviceRoot, "data", "analytics.json"),
    model: path.join(serviceRoot, "data", "online-models.json"),
    scoringReady: path.join(serviceRoot, "data", "scoring-ready.json"),
    scoredListings: path.join(serviceRoot, "data", "scored-listings.json"),
    scoringModel: path.join(serviceRoot, "data", "scoring-model.json"),
    scoringReport: path.join(serviceRoot, "data", "scoring-report.json"),
    serviceState: path.join(serviceRoot, "data", "service-state.json"),
    observations: path.join(serviceRoot, "data", "observations"),
    logFile: path.join(serviceRoot, "logs", path.basename(process.env.ANALYTICS_LOG_FILE || "service.jsonl")),
  },
  jsonSnapshotEvery: integer(
    process.env.ANALYTICS_JSON_SNAPSHOT_EVERY,
    25,
    1,
    1_000,
  ),
  retention: {
    maxObservationsPerListing: integer(process.env.ANALYTICS_MAX_OBSERVATIONS_PER_LISTING, 50, 1, 1_000),
    maxLogBytes: integer(process.env.ANALYTICS_MAX_LOG_BYTES, 25_000_000, 100_000, 1_000_000_000),
    logArchives: integer(process.env.ANALYTICS_LOG_ARCHIVES, 5, 1, 50),
    debugArtifactDays: integer(process.env.ANALYTICS_DEBUG_ARTIFACT_DAYS, 14, 1, 365),
  },
  logLevel: process.env.ANALYTICS_LOG_LEVEL || "debug",
  logToFile: bool(process.env.ANALYTICS_LOG_TO_FILE, true),
  resourceLogIntervalMs: integer(process.env.ANALYTICS_RESOURCE_LOG_INTERVAL_MS, 60_000, 10_000, 3_600_000),
  crawlerControl: {
    host: process.env.ANALYTICS_CRAWLER_CONTROL_HOST || "127.0.0.1",
    port: integer(process.env.ANALYTICS_CRAWLER_CONTROL_PORT, 4568, 1, 65535),
    url: process.env.ANALYTICS_CRAWLER_CONTROL_URL || "http://127.0.0.1:4568",
    token: process.env.ANALYTICS_CRAWLER_CONTROL_TOKEN || null,
  },
  scorerHealth: {
    host: process.env.ANALYTICS_SCORER_HEALTH_HOST || "127.0.0.1",
    port: integer(process.env.ANALYTICS_SCORER_HEALTH_PORT, 4569, 1, 65535),
  },
};
