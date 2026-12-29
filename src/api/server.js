import http from "node:http";
import { createCollector } from "./androidCollector.mjs";
import { readFile, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { buildDashboardPayload } from "./dashboard.js";
import { assignmentKeys, catalogPhoto, parseCatalogRequest, staffListing, staffScoreDetail, neutralMarketData } from "./staffCatalog.js";
import { isCatalogId } from "../storage/combinedCatalog.js";
import { kashanoCatalog, kashanoDetail } from "./kashanoCatalog.js";
import {
  buildScoreDetail,
  buildScoringAnalytics,
  buildScoringWorkshop,
} from "./scoringViews.js";
import { buildLocationView } from "./locationViews.js";
import { fetchNearbyPlaces } from "../services/neshanPlaces.js";
import { buildDataQualityBaseline } from "./dataQuality.js";
import {
  describeListingEvidence,
  listingEvidenceRunId,
} from "./listingEvidence.js";
import {
  calculateSavedScenario,
  scenarioDocument,
} from "../scoring/scenarioService.js";
import {
  assertBuyerCriteriaPrivacy,
  BUYER_MATCH_AMENITIES,
  normalizeBuyerMatchRequest,
} from "../search/buyerMatcher.js";
import { normalizeListingPage } from "../storage/listingPagination.js";
import { OpenAIVoiceService } from "../services/openaiVoice.js";
import {
  authorizeAnalyticsRequestWithIdentity,
  DIVAR_ACCOUNTS_PATH,
  KASHANO_CATALOG_PATH,
  isKashanoPath,
  isCatalogPath,
  PUBLIC_DASHBOARD_FILE,
} from "../security/authorization.js";
import { createAnalyticsIdentityAdapter } from "../security/analyticsIdentityAdapter.js";
import {
  createDivarConnection,
  DIVAR_CALLBACK_PATH,
  DIVAR_CONNECTION_PATH,
  DIVAR_LISTING_TOKEN,
} from "../security/divarConnection.js";
import {
  createDivarPrivateContact,
  DIVAR_PRIVATE_CONTACT_PATH,
  DIVAR_PRIVATE_LOGIN_PATH,
  DIVAR_PRIVATE_LOOKUP_PATH,
  DIVAR_PRIVATE_VERIFY_PATH,
} from "../security/divarPrivateContact.js";
import { getDivarToken } from "../utils/divarUrl.js";
import { DivarAccount } from "../models/divarAccount.js";
import {
  initiateAccountOnboarding,
  processIncomingSms,
  manualVerifyOtp,
} from "../collector/divarPoolManager.js";

// Only log known labels. Errors and provider responses may contain credentials.
const contactReasons = new Set([
  "DIVAR_LOGIN_REJECTED",
  "DIVAR_CAPTCHA_REQUIRED",
  "DIVAR_ACCESS_BLOCKED",
  "DIVAR_REQUEST_FAILED",
  "DIVAR_RESPONSE_TOO_LARGE",
  "DIVAR_RESPONSE_INVALID",
  "DIVAR_LOGIN_RESPONSE_INVALID",
  "DIVAR_PRIVATE_TOKEN_INVALID",
  "INVALID_PHONE",
  "INVALID_LOGIN_INPUT",
  "INVALID_CONTACT_INPUT",
]);
const networkReasons = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EADDRNOTAVAIL",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
  "CERT_HAS_EXPIRED",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

function contactFailureReason(error) {
  if (contactReasons.has(error.message)) return error.message;
  const code = error.cause?.code ?? error.code;
  if (networkReasons.has(code)) return code;
  if (error.name === "TimeoutError") return "TIMEOUT";
  if (error.name === "AbortError") return "ABORTED";
  if (error.code === "invalid-origin") return "INVALID_ORIGIN";
  if (error.status === 400) return "INVALID_JSON";
  if (error.status === 413) return "REQUEST_TOO_LARGE";
  if (error.name?.startsWith("Mongo")) return "DATABASE_ERROR";
  if (error.message === "fetch failed") return "FETCH_FAILED";
  return "UNEXPECTED_ERROR";
}

// Never log the exception text here. Mongo errors can contain source data
// or connection settings. The dashboard displays the matching request ID.
function kashanoFailureReason(error) {
  if (!error) return "mongo-not-connected";
  if (error.code === 50 || error.name === "MongoNetworkTimeoutError") return "mongo-timeout";
  if (error.code === 13) return "mongo-access-denied";
  if (error.name?.startsWith("Mongo")) return "mongo-query-failed";
  if (error.message === "private-key-or-record-invalid") return "private-key-or-record-invalid";
  if (/^(?:Invalid )?KASHANO_PRIVATE_(KEY|DB|RETENTION_DAYS) /.test(error.message)) return "private-config-invalid";
  return "unexpected-error";
}

function kashanoUnavailable(response, logger, requestId, path, error) {
  const reason = kashanoFailureReason(error);
  logger.warn("kashano.catalog.failed", "Kashano data unavailable", {
    requestId, operation: path === KASHANO_CATALOG_PATH ? "list" : "detail", reason,
    ...(Number.isInteger(error?.code) && { code: error.code }),
  });
  return sendJson(response, 503, { error: "staging-unavailable", requestId }, { sameOrigin: true });
}

function sendJson(response, status, value, { maximumBytes = null, sameOrigin = false } = {}) {
  const body = JSON.stringify(value, null, 2);
  if (maximumBytes && Buffer.byteLength(body) > maximumBytes) {
    return sendJson(response, 503, {
      error: "response-too-large",
      message: "The bounded response exceeded its safety limit.",
    });
  }
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...(sameOrigin ? { "Cross-Origin-Resource-Policy": "same-origin" } : { "Access-Control-Allow-Origin": "*" }),
  });
  response.end(body);
}

const STATIC_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff2": "font/woff2",
};

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

function createCachedJsonReader(file, fallback = null) {
  let cachedSignature = null;
  let cachedValue = fallback;
  let pending = null;

  return async function readCachedJson() {
    let metadata;
    try {
      metadata = await stat(file);
    } catch (error) {
      if (error.code === "ENOENT") return fallback;
      throw error;
    }

    const signature = `${metadata.mtimeMs}:${metadata.size}`;
    if (signature === cachedSignature) return cachedValue;
    if (pending?.signature === signature) return pending.promise;

    const promise = readJson(file, fallback)
      .then((value) => {
        cachedSignature = signature;
        cachedValue = value;
        return value;
      })
      .finally(() => {
        if (pending?.promise === promise) pending = null;
      });
    pending = { signature, promise };
    return promise;
  };
}

async function sendStatic(response, file, type, cacheControl = "no-cache") {
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": type,
      "Content-Length": body.length,
      "Cache-Control": cacheControl,
      "Content-Security-Policy":
        "default-src 'self'; style-src 'self' 'unsafe-inline' https://static.neshan.org; script-src 'self' https://static.neshan.org; img-src 'self' data: blob: https:; connect-src 'self' https://*.neshan.org; worker-src blob:",
    });
    response.end(body);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function numberParam(value, fallback, minimum, maximum) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed)
    ? Math.min(maximum, Math.max(minimum, parsed))
    : fallback;
}

async function readJsonBody(request, maximumBytes = 1_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBytes)
      throw Object.assign(new Error("Request body is too large"), {
        status: 413,
      });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON"), {
      status: 400,
    });
  }
}

async function readBinaryBody(request, maximumBytes = 12_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBytes)
      throw Object.assign(new Error("Audio is too large"), {
        status: 413,
        code: "audio-too-large",
      });
    chunks.push(chunk);
  }
  if (!size)
    throw Object.assign(new Error("Audio is required"), {
      status: 400,
      code: "audio-required",
    });
  return Buffer.concat(chunks);
}

function listingQueryOptions(url, queryMaxTimeMs = 2_000) {
  const { offset, limit } = normalizeListingPage({
    offset: url.searchParams.get("offset") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
  });
  const districts = url.searchParams
    .getAll("district")
    .filter((value) => value && value !== "all");
  const area = url.searchParams.get("area");
  const city = url.searchParams.get("city");
  const category = url.searchParams.get("category");
  const transactionType = url.searchParams.get("transactionType");
  const advertiserType = url.searchParams.get("advertiserType");
  const query = url.searchParams.get("q");
  const readiness = url.searchParams.get("readiness");
  const lifecycleStatus = url.searchParams.get("status");
  const numeric = (name, minimum = 0, maximum = Number.POSITIVE_INFINITY) => {
    if (!url.searchParams.has(name)) return undefined;
    const value = Number(url.searchParams.get(name));
    if (!Number.isFinite(value) || value < minimum || value > maximum) {
      throw Object.assign(
        new Error(`${name} is outside its allowed numeric range`),
        { status: 400, code: "invalid-search-range" },
      );
    }
    return value;
  };
  const amenities = url.searchParams.getAll("amenity");
  if (amenities.some((value) => !BUYER_MATCH_AMENITIES.includes(value))) {
    throw Object.assign(new Error("invalid-amenity"), {
      status: 400,
      code: "invalid-amenity",
    });
  }
  const rawSeenAfter = url.searchParams.get("seenAfter");
  const seenAfter = rawSeenAfter ? new Date(rawSeenAfter) : undefined;
  if (seenAfter && !Number.isFinite(seenAfter.getTime()))
    throw Object.assign(new Error("invalid-seen-after"), {
      status: 400,
      code: "invalid-seen-after",
    });
  const sort = url.searchParams.get("sort") || "newest";
  if (!["newest", "price-asc", "price-desc", "area-desc"].includes(sort))
    throw Object.assign(new Error("invalid-sort"), {
      status: 400,
      code: "invalid-sort",
    });
  if (transactionType && !["buy", "rent"].includes(transactionType))
    throw Object.assign(new Error("invalid-transaction-type"), {
      status: 400,
      code: "invalid-transaction-type",
    });
  return {
    offset,
    limit,
    districts,
    city,
    area,
    category,
    transactionType,
    advertiserType,
    query,
    readiness,
    status: lifecycleStatus,
    minPrice: numeric("minPrice"),
    maxPrice: numeric("maxPrice"),
    minPricePerMeter: numeric("minPricePerMeter"),
    maxPricePerMeter: numeric("maxPricePerMeter"),
    minArea: numeric("minArea"),
    maxArea: numeric("maxArea"),
    minRooms: numeric("minRooms"),
    maxRooms: numeric("maxRooms"),
    minYear: numeric("minYear"),
    amenities,
    minLatitude: numeric("minLatitude", -90, 90),
    maxLatitude: numeric("maxLatitude", -90, 90),
    minLongitude: numeric("minLongitude", -180, 180),
    maxLongitude: numeric("maxLongitude", -180, 180),
    minScore: numeric("minScore"),
    maxScore: numeric("maxScore"),
    minConfidence: numeric("minConfidence"),
    maxRisk: numeric("maxRisk"),
    scoreBand: url.searchParams.get("scoreBand") || undefined,
    seenAfter,
    sort,
    queryMaxTimeMs,
  };
}

function withinSearchRange(value, minimum, maximum) {
  if (minimum == null && maximum == null) return true;
  return (
    Number.isFinite(value) &&
    (minimum == null || value >= minimum) &&
    (maximum == null || value <= maximum)
  );
}

function matchesListingQuery(listing, url) {
  const value = (name) => url.searchParams.get(name);
  const numeric = (name) => {
    const number = Number(value(name));
    return value(name) !== null && Number.isFinite(number) ? number : null;
  };
  const districts = url.searchParams
    .getAll("district")
    .filter((item) => item && item !== "all");
  if (
    districts.length &&
    !districts.some(
      (district) =>
        listing.neighborhood === district ||
        listing.district === district ||
        listing.crawlPartition?.area?.name === district ||
        listing.crawlPartition?.area?.slug === district ||
        listing.crawlPartition?.area?.municipalDistricts?.includes(
          Number(district),
        ),
    )
  )
    return false;
  const category = value("category");
  if (
    category &&
    category !== "all" &&
    listing.subcategory !== category &&
    listing.crawlPartition?.category !== category
  )
    return false;
  const advertiser = value("advertiserType");
  if (
    advertiser &&
    advertiser !== "all" &&
    listing.advertiserType !== advertiser
  )
    return false;
  const readiness = value("readiness");
  if (
    readiness &&
    readiness !== "all" &&
    listing.quality?.outcome !== readiness
  )
    return false;
  const status = value("status");
  if (status && status !== "all" && listing.lifecycle?.status !== status)
    return false;
  const query = String(value("q") || "")
    .trim()
    .toLocaleLowerCase("fa");
  if (
    query &&
    !`${listing.title} ${listing.description || ""} ${listing.neighborhood || ""} ${listing.token}`
      .toLocaleLowerCase("fa")
      .includes(query)
  )
    return false;
  const ranges = [
    [listing.pricing?.price, numeric("minPrice"), numeric("maxPrice")],
    [
      listing.pricing?.pricePerMeter,
      numeric("minPricePerMeter"),
      numeric("maxPricePerMeter"),
    ],
    [listing.property?.area, numeric("minArea"), numeric("maxArea")],
    [listing.property?.rooms, numeric("minRooms"), numeric("maxRooms")],
    [listing.property?.constructionYear, numeric("minYear"), null],
  ];
  if (
    ranges.some(
      ([item, minimum, maximum]) => !withinSearchRange(item, minimum, maximum),
    )
  )
    return false;
  if (
    url.searchParams
      .getAll("amenity")
      .some((key) => listing.amenities?.[key] !== true)
  )
    return false;
  return true;
}

function matchesScoreCriteria(score, options, { scenario = false } = {}) {
  const recommendation = scenario
    ? score?.scenario?.recommendation
    : score?.scores?.recommendation;
  const band = scenario ? score?.scenario?.band : score?.scores?.band;
  return (
    withinSearchRange(recommendation, options.minScore, options.maxScore) &&
    (!options.scoreBand ||
      options.scoreBand === "all" ||
      band === options.scoreBand) &&
    withinSearchRange(score?.scores?.confidence, options.minConfidence) &&
    withinSearchRange(score?.scores?.risk, null, options.maxRisk)
  );
}

function plainScenario(document) {
  const value =
    typeof document?.toObject === "function"
      ? document.toObject({ flattenMaps: true })
      : document;
  const { _id, ...scenario } = JSON.parse(JSON.stringify(value));
  return scenario;
}

function externalListing(listing, { includeProvider = false, webService = false } = {}) {
  const { source, ...fields } = listing;
  const latitude = listing.coordinates?.latitude;
  const longitude = listing.coordinates?.longitude;
  const value = {
    ...fields,
    ...(includeProvider && source ? { source: { provider: source.provider } } : {}),
    coordinates: {
      ...listing.coordinates,
      latitude: Number.isFinite(latitude) ? Number(latitude.toFixed(4)) : null,
      longitude: Number.isFinite(longitude)
        ? Number(longitude.toFixed(4))
        : null,
    },
  };
  if (includeProvider) return value;
  const neutral = neutralMarketData(value);
  // Web persists the original Divar media in its own snapshots. Its API
  // checks the viewer's role before rendering an outbound source link.
  return webService ? { ...neutral, url: value.url, images: value.images } : neutral;
}

export const _catalogFilterHelpers = {
  matchesListingQuery,
  matchesScoreQuery: (score, url, mode) =>
    matchesScoreCriteria(score, listingQueryOptions(url), mode),
};

function dashboardRoute(pathname) {
  return (
    pathname === "/" ||
    pathname === "/score-analytics" ||
    pathname === "/score-workshop" ||
    pathname === "/data-quality" ||
    pathname === "/catalog" ||
    /^\/kashano(?:\/[A-Za-z0-9_-]{1,192})?\/?$/.test(pathname) ||
    pathname === "/buyer-matching" ||
    pathname === "/auth/callback" ||
    /^\/explore(?:\/[a-z0-9-]+)?$/i.test(pathname) ||
    /^\/listing\/[A-Za-z0-9_-]+$/.test(pathname)
  );
}

export function createAnalyticsServer({
  config,
  store,
  analytics,
  crawler,
  logger,
  resourceMonitor = null,
  identityAdapter = null,
  divarOptions,
  divarPrivateOptions,
  onboardDivarAccount = initiateAccountOnboarding,
}) {
  const identity = identityAdapter || createAnalyticsIdentityAdapter(config);
  const divar = createDivarConnection(config.divar, identity, divarOptions);

  const outboundIps = (process.env.OUTBOUND_IPS || "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);

  let outboundIpIndex = 0;
  const outboundAgents = outboundIps.map(
    (ip) => new Agent({ connect: { localAddress: ip } }),
  );

  function rotatingDivarFetch(url, options = {}) {
    if (outboundAgents.length === 0) {
      return fetch(url, options);
    }
    const dispatcher = outboundAgents[outboundIpIndex % outboundAgents.length];
    outboundIpIndex = (outboundIpIndex + 1) % outboundAgents.length;
    return fetch(url, { ...options, dispatcher });
  }

  const divarPrivate = createDivarPrivateContact(config.divar, identity, {
    fetchImpl: rotatingDivarFetch,
    ...divarPrivateOptions,
  });
  const scenarioModel = store.scoringScenarioModel;
  let recommendationAnalysisCache = { key: null, value: new Map() };
  let activeBuyerSearches = 0;
  const readScoredSnapshot = createCachedJsonReader(
    config.paths.scoredListings,
    null,
  );
  const scoredDocumentCache = { value: null, expiresAt: 0, pending: null };
  const scenarioCalculationCache = new Map();
  const openaiVoice = new OpenAIVoiceService({
    apiKey: config.openaiApiKey,
    options: config.openai,
  });
  const annotateListings = async (listings, visibility) => {
    let context = null;
    if (typeof store.listingEvidenceBatch === "function" && listings.length) {
      try {
        context = await store.listingEvidenceBatch(listings, {
          queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
        });
      } catch {
        logger.warn(
          "listing.evidence.unavailable",
          "Listing evidence is temporarily unavailable",
        );
      }
    }
    return listings.map((listing) => ({
      ...externalListing(listing, visibility),
      listingEvidence: describeListingEvidence(
        listing,
        context?.scoreAvailable
          ? context.scores.get(listing.token) || null
          : undefined,
        context?.runs.get(listingEvidenceRunId(listing)) || null,
      ),
      ...(listing.scenarioScore
        ? {
            scenarioEvidence: describeListingEvidence(
              listing,
              listing.scenarioScore,
            ).score,
          }
        : {}),
    }));
  };
  const loadScoredDocument = async () => {
    if (typeof store.latestScoredListings === "function") {
      const latest = await store.latestScoredListings();
      if (latest.listings.length)
        return {
          schemaVersion: "1.0.0",
          scoringVersion: latest.model.version,
          generatedAt: latest.model.generatedAt,
          modelValidation: latest.model.metrics?.modelValidation || {},
          summary: latest.model.metrics?.scoring || {},
          valuationValidation:
            latest.model.metrics?.scoring?.valuationValidation || {},
          listings: latest.listings,
          source: { type: "mongodb", modelId: latest.model.modelId },
        };
    }
    return readScoredSnapshot();
  };
  const readScoredDocument = async () => {
    const now = Date.now();
    if (scoredDocumentCache.value && scoredDocumentCache.expiresAt > now) {
      return scoredDocumentCache.value;
    }
    if (scoredDocumentCache.pending) return scoredDocumentCache.pending;
    scoredDocumentCache.pending = loadScoredDocument()
      .then((value) => {
        scoredDocumentCache.value = value;
        scoredDocumentCache.expiresAt = Date.now() + 15_000;
        return value;
      })
      .finally(() => {
        scoredDocumentCache.pending = null;
      });
    return scoredDocumentCache.pending;
  };
  const calculateScenario = (scoredDocument, stored) => {
    const scenario = plainScenario(stored);
    const scoreVersion = [
      scoredDocument?.source?.modelId,
      scoredDocument?.scoringVersion,
      scoredDocument?.generatedAt,
      scoredDocument?.listings?.length,
    ].join(":");
    const key = JSON.stringify([
      scenario.scenarioId,
      scenario.updatedAt,
      scenario.config,
      scoreVersion,
    ]);
    if (scenarioCalculationCache.has(key))
      return scenarioCalculationCache.get(key);
    const calculated = calculateSavedScenario(scoredDocument, scenario);
    scenarioCalculationCache.set(key, calculated);
    while (scenarioCalculationCache.size > 24) {
      scenarioCalculationCache.delete(
        scenarioCalculationCache.keys().next().value,
      );
    }
    return calculated;
  };

  const scenarioPage = async (scenarioId, options) => {
    if (!scenarioModel)
      return { status: 503, error: "mongodb-required" };
    const [stored, scoredDocument] = await Promise.all([
      scenarioModel
        .findOne({ scenarioId, active: true })
        .lean(),
      readScoredDocument(),
    ]);
    if (!stored)
      return { status: 404, error: "scenario-not-found" };
    if (!scoredDocument?.listings)
      return { status: 404, error: "scores-not-generated" };
    const calculated = calculateScenario(scoredDocument, stored);
    const { offset, limit } = options;
    const byToken = new Map(
      calculated.rows
        .filter((row) =>
          matchesScoreCriteria(row, options, { scenario: true }),
        )
        .map((row) => [row.token, row]),
    );
    const page = await store.queryListings({
      ...options,
      rankedTokens: [...byToken.keys()],
    });
    if (options.catalog?.mode === "districts") return page;
    const scenarioListings = page.listings.map((listing) => {
      const row = byToken.get(listing.token);
      return {
        ...listing,
        scenarioScore: {
          scenarioId: calculated.scenarioId,
          scenarioName: calculated.name,
          rank: row.scenario.rank,
          recommendation: row.scenario.recommendation,
          confidence: row.scores.confidence,
          generatedAt: scoredDocument.generatedAt,
          band: row.scenario.band,
          dealValue: row.scenario.dealValue,
          propertyQuality: row.scenario.property.score,
          neighborhoodScore: row.scenario.neighborhoodScore,
          confidenceGate: Number(row.scenario.confidenceGate.toFixed(4)),
          riskGate: Number(row.scenario.riskGate.toFixed(4)),
        },
      };
    });
    return {
      scenario: {
        scenarioId: calculated.scenarioId,
        name: calculated.name,
        description: calculated.description,
      },
      summary: calculated.summary,
      total: page.total,
      offset,
      limit,
      listings: scenarioListings,
    };
  };

  const resolveCatalogToken = async token => {
    if (!isCatalogId(token)) return token;
    const rows = await store.catalogRows([token], { identity: true });
    return rows.get(token)?.token;
  };

  const collector = createCollector({ store, readJsonBody });
  const server = http.createServer(async (request, response) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    const url = new URL(
      request.url,
      `http://${request.headers.host || "localhost"}`,
    );
    const originalPath = url.pathname;
    if (originalPath.startsWith("/api/internal/collector/")) {
      if (!collector) return sendJson(response, 404, { error: "not-found" });
      return collector.handle(request, response, url);
    }
    let status = 200;
    response.once("finish", () => {
      logger.info("http.request", "JSON API request completed", {
        requestId,
        method: request.method,
        path: url.pathname,
        status: response.statusCode,
        elapsedMs: Date.now() - startedAt,
      });
    });

    try {
      if (
        originalPath === "/api/sms-webhook" &&
        request.method === "POST"
      ) {
        const body = await readJsonBody(request, 65_536);
        const result = await processIncomingSms(body);
        return sendJson(response, 200, { ok: true, result });
      }

      if (originalPath === "/analytics-push") {
        if (request.method !== "POST")
          return sendJson(response, 405, { error: "method-not-allowed" });
        if (!identity.enabled || !identity.client?.pushDevice)
          return sendJson(response, 503, { error: "identity-required" });
        identity.validateOrigin(request);
        const session = await identity.authenticate(request, {
          requiredScope: "analytics:catalog",
          requestId,
        });
        if (!session.ok)
          return sendJson(response, session.status, { error: session.error });
        const data = await readJsonBody(request, 4096);
        if (
          data?.accountId !== session.principal ||
          !["settings", "subscribe", "unsubscribe", "test"].includes(
            data.action,
          )
        ) {
          return sendJson(response, 400, { error: "invalid-push-request" });
        }
        response.setHeader("Cache-Control", "private, no-store");
        const result = await identity.client.pushDevice({
          subject: session.principal,
          authorizationEstablishedAt: session.authorizationEstablishedAt,
          requestId,
          action: data.action,
          endpoint: data.endpoint,
          keys: data.keys,
        });
        return sendJson(response, 200, result);
      }
      const privateContactRoute = [
        DIVAR_PRIVATE_CONTACT_PATH,
        DIVAR_PRIVATE_LOGIN_PATH,
        DIVAR_PRIVATE_VERIFY_PATH,
        DIVAR_PRIVATE_LOOKUP_PATH,
      ].includes(originalPath);
      if (privateContactRoute) {
        response.setHeader("X-Request-ID", requestId);
        response.setHeader("Referrer-Policy", "no-referrer");
        const allowedMethods =
          originalPath === DIVAR_PRIVATE_CONTACT_PATH
            ? ["GET", "DELETE"]
            : ["POST"];
        if (!allowedMethods.includes(request.method)) {
          return sendJson(response, 405, { error: "method-not-allowed" });
        }
        if (!divarPrivate) {
          return request.method === "GET"
            ? sendJson(response, 200, { status: "unavailable" })
            : sendJson(response, 503, {
                error: "divar-private-contact-not-configured",
              });
        }
        if (request.method !== "GET") identity.validateOrigin(request);
        const session = await identity.authenticate(request, {
          requiredScope: request.method === "DELETE" ? "analytics:catalog" : "analytics:admin",
          requestId,
        });
        if (!session.ok)
          return sendJson(response, session.status, { error: session.error });
        if (request.method === "GET")
          return sendJson(response, 200, await divarPrivate.status(session));
        if (request.method === "DELETE") {
          return (await divarPrivate.disconnect(session))
            ? sendJson(response, 200, { status: "disconnected" })
            : sendJson(response, 401, { error: "session-expired" });
        }
        if (
          String(request.headers["content-type"] || "")
            .split(";")[0]
            .trim()
            .toLowerCase() !== "application/json"
        ) {
          return sendJson(response, 415, { error: "json-required" });
        }
        const body = await readJsonBody(request, 1_024);
        if (originalPath === DIVAR_PRIVATE_LOGIN_PATH) {
          const phone = body?.phone;
          if (typeof phone !== "string" || !/^09\d{9}$/.test(phone)) {
            return sendJson(response, 400, { error: "invalid-phone" });
          }
          const retryAfter = divarPrivate.retryAfter(
            session.principal,
            "login",
          );
          if (retryAfter) {
            response.setHeader("Retry-After", String(retryAfter));
            return sendJson(response, 429, {
              error: "divar-sign-in-rate-limited",
            });
          }
          const result = await divarPrivate.begin(session, phone);
          return result
            ? sendJson(response, 200, result)
            : sendJson(response, 401, { error: "session-expired" });
        }
        if (originalPath === DIVAR_PRIVATE_VERIFY_PATH) {
          const code = body?.code;
          if (typeof code !== "string" || !/^\d{4,8}$/.test(code)) {
            return sendJson(response, 400, {
              error: "invalid-verification-code",
            });
          }
          const result = await divarPrivate.verify(session, code);
          return result
            ? sendJson(response, 200, result)
            : sendJson(response, 400, { error: "verification-expired" });
        }
        const listingToken = body?.listingToken;
        if (
          typeof listingToken !== "string" ||
          !DIVAR_LISTING_TOKEN.test(listingToken)
        ) {
          return sendJson(response, 400, { error: "invalid-listing-token" });
        }
        const listing =
          typeof store.publicListing === "function"
            ? await store.publicListing(listingToken, {
                queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
              })
            : store.getListing(listingToken);
        if (!listing || (listing.source && listing.source.provider !== "divar") || getDivarToken(listing.url) !== listingToken) {
          return sendJson(response, 404, { error: "listing-not-found" });
        }
        const retryAfter = divarPrivate.retryAfter(session.principal, "lookup");
        if (retryAfter) {
          response.setHeader("Retry-After", String(retryAfter));
          return sendJson(response, 429, {
            error: "divar-contact-rate-limited",
          });
        }
        const result = await divarPrivate.lookup(session, listingToken);
        if (result && !result.phone) {
          logger.info(
            "divar.private-contact.empty",
            "No usable contact number returned",
            {
              requestId,
              path: originalPath,
              reason: "NO_CONTACT_NUMBER",
            },
          );
        }
        return result
          ? sendJson(response, 200, result)
          : sendJson(response, 401, { error: "private-contact-not-connected" });
      }
      if (
        originalPath === DIVAR_CONNECTION_PATH ||
        originalPath === DIVAR_CALLBACK_PATH
      ) {
        response.setHeader("Referrer-Policy", "no-referrer");
        const callback = originalPath === DIVAR_CALLBACK_PATH;
        if (
          !(callback ? ["GET"] : ["GET", "POST", "DELETE"]).includes(
            request.method,
          )
        ) {
          return sendJson(response, 405, { error: "method-not-allowed" });
        }
        if (!divar) {
          return callback || request.method !== "GET"
            ? sendJson(response, 503, { error: "divar-not-configured" })
            : sendJson(response, 200, { status: "unavailable" });
        }
        if (request.method !== "GET") identity.validateOrigin(request);
        const session = await identity.authenticate(request, {
          requiredScope: request.method === "DELETE" ? "analytics:catalog" : "analytics:admin",
          requestId,
        });
        if (!session.ok)
          return sendJson(response, session.status, { error: session.error });
        if (callback) {
          const outcome = await divar.complete(session, url.searchParams);
          if (!outcome)
            return sendJson(response, 400, { error: "invalid-divar-state" });
          response.writeHead(303, {
            Location: `/listing/${outcome.listingToken}?divar=${outcome.result}`,
            "Cache-Control": "no-store",
          });
          return response.end();
        }
        if (request.method === "GET")
          return sendJson(response, 200, divar.status(session));
        if (request.method === "DELETE") {
          return (await divar.disconnect(session))
            ? sendJson(response, 200, { status: "disconnected" })
            : sendJson(response, 401, { error: "session-expired" });
        }
        if (
          String(request.headers["content-type"] || "")
            .split(";")[0]
            .trim()
            .toLowerCase() !== "application/json"
        ) {
          return sendJson(response, 415, { error: "json-required" });
        }
        const body = await readJsonBody(request, 1_024);
        const token = body?.listingToken;
        if (typeof token !== "string" || !DIVAR_LISTING_TOKEN.test(token))
          return sendJson(response, 400, { error: "invalid-listing-token" });
        const listing =
          typeof store.publicListing === "function"
            ? await store.publicListing(token, {
                queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
              })
            : store.getListing(token);
        if (!listing || (listing.source && listing.source.provider !== "divar") || getDivarToken(listing.url) !== token)
          return sendJson(response, 404, { error: "listing-not-found" });
        const retryAfter = divar.retryAfter(session.principal);
        if (retryAfter) {
          response.setHeader("Retry-After", String(retryAfter));
          return sendJson(response, 429, {
            error: "divar-sign-in-rate-limited",
          });
        }
        const authorizeUrl = await divar.begin(session, token);
        return authorizeUrl
          ? sendJson(response, 200, { authorizeUrl })
          : sendJson(response, 401, { error: "session-expired" });
      }
      if (
        request.method === "GET" &&
        originalPath === "/auth/v1/analytics/session"
      ) {
        const redirectUri =
          url.searchParams.get("redirectUri") ||
          config.identity?.allowedRedirectUris?.[0];
        return sendJson(
          response,
          200,
          await identity.current(request, response, { redirectUri, requestId }),
        );
      }
      if (
        request.method === "POST" &&
        originalPath === "/auth/v1/analytics/session"
      ) {
        const body = await readJsonBody(request, 8_192);
        return sendJson(
          response,
          201,
          await identity.exchange(request, response, body, requestId),
        );
      }
      if (
        request.method === "POST" &&
        originalPath === "/auth/v1/analytics/logout"
      ) {
        await readJsonBody(request, 1_024);
        return sendJson(
          response,
          200,
          await identity.logout(request, response),
        );
      }
      // The HTML shell contains no identity data or credential. It must load so
      // the browser can show accessible auth states and start Web authorization.
      if (
        identity.enabled &&
        request.method === "GET" &&
        dashboardRoute(originalPath) &&
        (originalPath !== "/data-quality" || request.headers.accept?.includes("text/html"))
      ) {
        const sent = await sendStatic(
          response,
          new URL("../../public/index.html", import.meta.url),
          STATIC_TYPES[".html"],
        );
        if (sent) return;
        return sendJson(response, 503, { error: "dashboard-not-built" });
      }

      const authorization = await authorizeAnalyticsRequestWithIdentity(
        request,
        originalPath,
        config.security,
        identity,
        requestId,
      );
      if (!authorization.ok) {
        logger.warn(
          "http.authorization.denied",
          "Analytics request authorization denied",
          {
            requestId,
            method: request.method,
            path: originalPath,
            requiredRole: authorization.classification.role,
            status: authorization.status,
            error: authorization.error,
          },
        );
        return sendJson(response, authorization.status, {
          error: authorization.error,
          requiredRole: authorization.classification.role,
          requestId,
        });
      }

      if (isCatalogPath(originalPath)) {
        const reply = (status, data) => sendJson(response, status, data, { sameOrigin: true, maximumBytes: 2_097_152 });
        if (request.method !== "GET") return reply(405, { error: "method-not-allowed" });
        const route = parseCatalogRequest(url);
        const admin = authorization.scopes.includes("analytics:admin");
        const reader = authorization.scopes.includes("analytics:read");
        if (!route || (!admin && route.token?.startsWith("kashano_"))) return reply(404, { error: "listing-not-found" });
        if (typeof store.catalogRows !== "function") return reply(503, { error: "mongodb-required", requestId });
        if (route.token) {
          if (route.mode === "matches" && !reader) return reply(403, { error: "forbidden" });
          const row = (await store.catalogRows([route.token])).get(route.token);
          if (!row) return reply(404, { error: "listing-not-found" });
          if (route.mode === "photos") {
            if (await catalogPhoto(row, route.index, url.searchParams.get("thumb") === "1",
              store.mongo.connection, authorization.principal, response)) return;
            return reply(404, { error: "photo-not-found" });
          }
          if (route.mode === "matches") {
            const result = await identity.client.customerMatches({
              subject: authorization.principal, authorizationEstablishedAt: authorization.authorizationEstablishedAt,
              listing: row, requestId,
            });
            return reply(200, result);
          }
          const [listing] = await annotateListings([row], { includeProvider: true });
          return reply(200, staffListing(listing, { admin }));
        }
        const { mode } = route;
        const region = url.searchParams.get("region");
        if (region !== null && !/^(?:[1-9]|1[0-9]|2[0-2])$/.test(region))
          return reply(400, { error: "invalid-region" });
        const options = listingQueryOptions(url, Math.max(4000, config.search?.queryMaxTimeMs || 0));
        options.catalog = { mode, region: mode === "list" && region ? Number(region) : null, admin };
        const scenario = url.searchParams.get("scenario");
        const ranked = scenario && scenario !== "all" && mode !== "facets";
        if (ranked && !reader) return reply(403, { error: "forbidden" });
        const result = ranked ? await scenarioPage(scenario, options) : await store.queryListings(options);
        if (result.error) return reply(result.status, { error: result.error });
        if (mode !== "list") return reply(200, result);
        const { offset, limit } = options;
        const page = await annotateListings(result.listings, { includeProvider: true });
        return reply(200, {
          schemaVersion: "1.0.0", generatedAt: new Date().toISOString(), total: result.total,
          offset, limit, hasMore: offset + page.length < result.total,
          listings: page.map(row => staffListing(row, { admin, summary: true })),
        });
      }

      if (isKashanoPath(originalPath)) {
        if (request.method !== "GET") return sendJson(response, 405, { error: "method-not-allowed" });
        const connection = store.mongo?.connection;
        if (!connection?.db) return kashanoUnavailable(response, logger, requestId, originalPath);
        const record = originalPath === KASHANO_CATALOG_PATH
          ? await kashanoCatalog(connection.db, url.searchParams)
          : await kashanoDetail(connection, originalPath.slice(KASHANO_CATALOG_PATH.length + 1), authorization.principal);
        return sendJson(response, record ? 200 : 404, record ?? { error: "listing-not-found" }, { sameOrigin: true });
      }

      if (originalPath === DIVAR_ACCOUNTS_PATH) {
        if (request.method === "GET") {
          const accounts = await DivarAccount.find({})
            .select(
              "phone status dailyLookups dailyLimit totalLookups lastUsedAt -_id",
            )
            .sort({ createdAt: -1 })
            .lean();
          const active = accounts.filter(
            (account) => account.status === "active",
          );
          const stats = {
            total: accounts.length,
            active: active.length,
            dailyLookups: accounts.reduce(
              (sum, a) => sum + (a.dailyLookups ?? 0),
              0,
            ),
            capacity: active.reduce((sum, a) => sum + (a.dailyLimit ?? 20), 0),
          };
          return sendJson(response, 200, { ok: true, stats, accounts });
        }

        if (!["POST", "DELETE"].includes(request.method)) {
          response.setHeader("Allow", "GET, POST, DELETE");
          return sendJson(response, 405, { error: "method-not-allowed" });
        }

        identity.validateOrigin(request);
        if (
          !/^application\/json(?:\s*;|$)/i.test(
            request.headers["content-type"] || "",
          )
        ) {
          return sendJson(response, 415, { error: "json-required" });
        }

        const body = await readJsonBody(request, 1024);
        const verification = request.method === "POST" && body?.action === "verify";
        const allowed = verification ? ["phone", "action", "code"] : ["phone"];
        if (!body || Object.keys(body).some(key => !allowed.includes(key)) || (verification && !body.code)) {
          return sendJson(response, 400, { error: "invalid-body" });
        }
        const phone =
          typeof body?.phone === "string" ? body.phone.trim() : null;

        if (!phone || !/^09\d{9}$/.test(phone)) {
          return sendJson(response, 400, { error: "invalid-phone" });
        }

        if (request.method === "POST") {
          // Manual OTP verification action
          if (body.action === "verify" && body.code) {
            try {
              const res = await manualVerifyOtp(phone, body.code);
              return sendJson(response, 200, {
                ok: true,
                status: "active",
                res,
              });
            } catch (verifyErr) {
              return sendJson(response, 400, { error: verifyErr.message });
            }
          }

          // Trigger Divar Login: sends real SMS and puts account in 'pending_verification'
          try {
            await onboardDivarAccount(phone);
            return sendJson(response, 200, {
              ok: true,
              status: "pending_verification",
            });
          } catch (onboardErr) {
            logger.warn("divar.onboard.failed", "Divar onboarding failed", {
              phone,
              error: onboardErr.message,
            });
            return sendJson(response, 502, {
              error: onboardErr.message || "divar-initiate-failed",
            });
          }
        }

        if (request.method === "DELETE") {
          const result = await DivarAccount.deleteOne({ phone });
          if (!result.deletedCount)
            return sendJson(response, 404, { error: "account-not-found" });
          return sendJson(response, 200, { ok: true });
        }
      }

      if (authorization.classification.audience === "web-staff" && originalPath.startsWith("/listing-assignments/")) {
        identity.validateOrigin(request);
        if (
          String(request.headers["content-type"] || "")
            .split(";")[0]
            .trim()
            .toLowerCase() !== "application/json"
        ) {
          return sendJson(response, 415, { error: "json-required" });
        }
        const body = await readJsonBody(request, 32_768);
        const action =
          originalPath === "/listing-assignments/summary"
            ? "summary"
            : "assign";
        const rawTokens = action === "summary" ? body?.tokens : [body?.token];
        if (
          !Array.isArray(rawTokens) ||
          !rawTokens.length ||
          rawTokens.length > 100 ||
          rawTokens.some(
            (token) =>
              typeof token !== "string" ||
              !/^[A-Za-z0-9_-]{1,200}$/.test(token),
          )
        ) {
          return sendJson(response, 400, { error: "invalid-listing-tokens" });
        }
        if (!authorization.scopes.includes("analytics:admin") && rawTokens.some(token => token.startsWith("kashano_")))
          return sendJson(response, 404, { error: "listing-not-found" });
        const keys = await assignmentKeys(store, rawTokens);
        if (keys.includes(null)) return sendJson(response, 404, { error: "listing-not-found" });
        const result = await identity.client.listingAssignments({
          subject: authorization.principal,
          authorizationEstablishedAt: authorization.authorizationEstablishedAt,
          requestId,
          action,
          ...(action === "summary"
            ? { tokens: [...new Set(keys)] }
            : { token: keys[0] }),
        });
        const assignments = new Map(result.listings.map(row => [row.token, row]));
        const references = new Map(rawTokens.map((token, index) => [token, keys[index]]));
        result.listings = Array.from(references, ([token, key]) => ({ ...assignments.get(key), token }));
        // Never forward the staff roster to a personal catalog session.
        if (authorization.scopes.includes("analytics:catalog")) {
          result.listings = result.listings.map(({ token, assignedToMe }) => ({
            token,
            assignedToMe,
            assignees: [],
          }));
        }
        const myListingsUrl = new URL(
          "/admin#Myproperties",
          identity.webAuthorizeUrl,
        ).href;
        return sendJson(response, 200, { ...result, myListingsUrl });
      }

      const webService = authorization.classification.audience === "service";
      // Internal v1 is an authenticated compatibility adapter over the stable
      // public market contracts. The service credential is never returned to
      // a browser, and CRM/customer identity is not accepted by these routes.
      if (
        request.method === "POST" &&
        url.pathname === "/internal/v1/listing-photos"
      ) {
        const body = await readJsonBody(request, 12000);
        if (
          !Array.isArray(body?.tokens) ||
          !body.tokens.length ||
          body.tokens.length > 50 ||
          body.tokens.some(
            (token) =>
              typeof token !== "string" ||
              !/^[A-Za-z0-9_-]{1,200}$/.test(token),
          )
        ) {
          return sendJson(response, 400, { error: "invalid-listing-tokens" });
        }
        const tokens = [...new Set(body.tokens)];
        const found =
          typeof store.listingPhotos === "function"
            ? await store.listingPhotos(tokens)
            : tokens.map((token) => store.getListing(token)).filter(Boolean);
        return sendJson(response, 200, {
          listings: found.map(({ token, images }) => ({
            token,
            images: (images || [])
              .slice(0, 4)
              .map(({ thumbnailUrl, url }) => ({ thumbnailUrl, url })),
          })),
        });
      }
      if (
        request.method === "GET" &&
        url.pathname === "/internal/v1/listings"
      ) {
        url.pathname = "/listings";
      } else if (
        request.method === "POST" &&
        url.pathname === "/internal/v1/buyer-matches/search"
      ) {
        url.pathname = "/buyer-matches/search";
      } else {
        const internalListing = url.pathname.match(
          /^\/internal\/v1\/listings\/([A-Za-z0-9_-]+)$/,
        );
        if (request.method === "GET" && internalListing && isCatalogId(internalListing[1])) {
          const key = internalListing[1];
          const listing = (await store.catalogRows([key])).get(key);
          if (!listing) return sendJson(response, 404, { error: "listing-not-found" });
          const [row] = await annotateListings([listing], { includeProvider: true });
          return sendJson(response, 200, { ...staffListing(row), images: [] }, { sameOrigin: true });
        }
        if (request.method === "GET" && internalListing)
          url.pathname = `/listings/${internalListing[1]}`;
      }

      if (request.method === "GET" && url.pathname === "/health") {
        return sendJson(response, 200, {
          status: "ok",
          service: "owj-market-analytics",
          time: new Date().toISOString(),
        });
      }

      if (request.method === "GET" && url.pathname === "/ready") {
        const identityReady = !identity.enabled || identity.client.configured;
        return sendJson(response, identityReady ? 200 : 503, {
          status: identityReady ? "ready" : "not-ready",
          service: "owj-market-analytics",
          storage: config.mongoUri ? "mongodb" : "json",
          webIdentity: identity.enabled
            ? identity.client.configured
              ? "configured"
              : "unavailable"
            : "disabled",
        });
      }

      const internalValuation = originalPath.match(
        /^\/internal\/v1\/listings\/([A-Za-z0-9_-]+)\/valuation$/,
      );
      if (request.method === "GET" && internalValuation) {
        if (typeof store.listingValuation !== "function") {
          return sendJson(response, 503, { error: "mongodb-required" });
        }
        const valuation = await store.listingValuation(internalValuation[1], {
          queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
        });
        if (!valuation)
          return sendJson(response, 503, {
            error: "valuation-unavailable",
            token: internalValuation[1],
          });
        return valuation.valuationStatus === "missing-listing"
          ? sendJson(response, 404, valuation)
          : sendJson(response, 200, valuation, { maximumBytes: 131_072 });
      }

      if (request.method === "GET" && url.pathname === "/map-config") {
        return sendJson(response, 200, {
          provider: "neshan",
          key: config.neshanMapKey,
          mapEnabled: Boolean(config.neshanMapKey),
          nearbyServicesConfigured: Boolean(config.neshanServiceKey),
        });
      }

      if (request.method === "GET" && url.pathname === "/listing-facets") {
        const facets =
          typeof store.listingFacets === "function"
            ? await store.listingFacets()
            : { districts: [], categories: [], bounds: {} };
        return sendJson(response, 200, facets);
      }

      if (request.method === "GET" && url.pathname === "/ai/voice/status") {
        return sendJson(response, 200, {
          enabled: openaiVoice.enabled,
          transcriptionModel: openaiVoice.enabled
            ? config.openai?.transcriptionModel
            : null,
          filterModel: openaiVoice.enabled ? config.openai?.filterModel : null,
          speechModel: openaiVoice.enabled
            ? config.openai?.realtimeModel
            : null,
        });
      }

      if (
        request.method === "POST" &&
        url.pathname === "/ai/voice/catalog-filters"
      ) {
        const mimeType = String(request.headers["content-type"] || "")
          .split(";")[0]
          .trim()
          .toLowerCase();
        if (
          !new Set([
            "audio/webm",
            "audio/ogg",
            "audio/mp4",
            "audio/mpeg",
            "audio/wav",
            "audio/x-wav",
          ]).has(mimeType)
        ) {
          throw Object.assign(new Error("Unsupported audio format"), {
            status: 415,
            code: "unsupported-audio",
          });
        }
        const audio = await readBinaryBody(request);
        const [facets, scenarios] = await Promise.all([
          typeof store.listingFacets === "function"
            ? store.listingFacets()
            : Promise.resolve({ districts: [], categories: [] }),
          scenarioModel
            ? scenarioModel
                .find({ active: true })
                .select({ _id: 0, scenarioId: 1, name: 1 })
                .lean()
            : Promise.resolve([]),
        ]);
        const result = await openaiVoice.voiceToFilters(audio, {
          mimeType,
          districts: facets.districts || [],
          categories: facets.categories || [],
          scenarios,
        });
        logger.info(
          "openai.voice.catalog-filters",
          "Voice catalog filters created",
          {
            requestId,
            audioBytes: audio.length,
            transcriptCharacters: result.transcript.length,
            districtCount: result.filters.districts.length,
            scenarioSelected: Boolean(result.filters.scenarioId),
          },
        );
        return sendJson(response, 200, result);
      }

      if (request.method === "POST" && url.pathname === "/ai/voice/speech") {
        const body = await readJsonBody(request, 8_000);
        const text = typeof body.text === "string" ? body.text.trim() : "";
        if (!text || text.length > 800) {
          throw Object.assign(
            new Error("Speech text must contain 1 to 800 characters"),
            { status: 400, code: "invalid-speech-text" },
          );
        }
        const audio = await openaiVoice.synthesize(text);
        response.writeHead(200, {
          "Content-Type": "audio/wav",
          "Content-Length": audio.length,
          "Cache-Control": "no-store",
          "X-Audio-Generated-By": "OpenAI",
        });
        response.end(audio);
        return;
      }

      if (
        request.method === "GET" &&
        url.pathname === "/buyer-matches/options"
      ) {
        const facets =
          typeof store.listingFacets === "function"
            ? await store.listingFacets()
            : { districts: [], categories: [], bounds: {} };
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          transactionTypes: ["buy", "rent"],
          propertyTypes: facets.categories,
          locations: facets.districts,
          amenities: BUYER_MATCH_AMENITIES,
          bounds: facets.bounds,
        });
      }

      if (
        request.method === "POST" &&
        url.pathname === "/buyer-matches/search"
      ) {
        if (typeof store.matchBuyerRequirement !== "function") {
          return sendJson(response, 503, { error: "mongodb-required" });
        }
        const maximumConcurrent = config.search?.maxConcurrent || 4;
        if (activeBuyerSearches >= maximumConcurrent) {
          response.setHeader("Retry-After", "2");
          return sendJson(response, 503, {
            error: "buyer-search-busy",
            message: "Search capacity is busy; retry shortly.",
          });
        }
        activeBuyerSearches += 1;
        const searchStartedAt = Date.now();
        try {
          const body = await readJsonBody(request, 64_000);
          assertBuyerCriteriaPrivacy(body);
          const requirement = normalizeBuyerMatchRequest(
            body.requirement || body,
          );
          const limit = numberParam(body.page?.limit, 30, 1, 50);
          const result = await store.matchBuyerRequirement(requirement, {
            limit,
            cursor: body.page?.cursor || null,
            candidateLimit: config.search?.maxCandidates || 500,
            queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
          });
          logger.info(
            "buyer-match.search",
            "Buyer requirement search completed",
            {
              requestId,
              elapsedMs: Date.now() - searchStartedAt,
              total: result.total,
              evaluated: result.evaluated,
              returned: result.matches.length,
              truncated: result.truncated,
              transactionType: requirement.transactionType,
              locationCount: requirement.locations.length,
              requiredAmenityCount: requirement.requiredAmenities.length,
            },
          );
          return sendJson(
            response,
            200,
            {
              schemaVersion: "1.0.0",
              generatedAt: new Date().toISOString(),
              requirement,
              total: result.total,
              evaluated: result.evaluated,
              truncated: result.truncated,
              nextCursor: result.nextCursor,
              model: result.model,
              matches: result.matches.map((row) => ({
                matchScore: row.matchScore,
                components: row.components,
                reasons: row.reasons,
                marketScore: row.market
                  ? {
                      rank: row.market.rank,
                      recommendation: row.market.recommendation,
                      confidence: row.market.confidence,
                      propertyQuality: row.market.propertyQuality,
                      risk: row.market.risk,
                      band: row.market.band,
                    }
                  : null,
                listing: externalListing(row.listing),
              })),
            },
            { maximumBytes: 1_048_576 },
          );
        } finally {
          activeBuyerSearches -= 1;
        }
      }

      const isDataQualityRequest =
        url.pathname === "/data-quality-data" ||
        (url.pathname === "/data-quality" &&
          !request.headers.accept?.includes("text/html"));
      if (request.method === "GET" && isDataQualityRequest) {
        const [scoredDocument, scoringReport, databaseMetrics] =
          await Promise.all([
            readScoredDocument(),
            readJson(config.paths.scoringReport, null),
            typeof store.marketMetrics === "function"
              ? store
                  .marketMetrics({
                    queryMaxTimeMs: Math.max(
                      5_000,
                      config.search?.queryMaxTimeMs || 0,
                    ),
                  })
                  .catch((error) => {
                    logger.warn(
                      "market-metrics.unavailable",
                      "Full-database data-quality metrics unavailable; using bounded working set",
                      { error: error.message },
                    );
                    return null;
                  })
              : null,
          ]);
        return sendJson(
          response,
          200,
          buildDataQualityBaseline({
            listings: store.getListings(),
            scoredDocument,
            scoringReport,
            workingSet:
              typeof store.cacheStatus === "function"
                ? store.cacheStatus()
                : null,
            databaseMetrics,
          }),
        );
      }

      if (request.method === "GET" && url.pathname === "/dashboard") {
        const [
          analyticsDocument,
          savedServiceState,
          scoredDocument,
          databaseMetrics,
        ] = await Promise.all([
          readJson(config.paths.analytics, analytics.publicSnapshot()),
          store.readServiceState(),
          readScoredDocument(),
          typeof store.marketMetrics === "function"
            ? store
                .marketMetrics({
                  queryMaxTimeMs: Math.max(
                    5_000,
                    config.search?.queryMaxTimeMs || 0,
                  ),
                })
                .catch((error) => {
                  logger.warn(
                    "market-metrics.unavailable",
                    "Full-database dashboard metrics unavailable; using bounded working set",
                    { error: error.message },
                  );
                  return null;
                })
            : null,
        ]);
        const liveCrawl = crawler.snapshot();
        const dashboardCrawl =
          liveCrawl.status === "idle" && savedServiceState?.crawl
            ? savedServiceState.crawl
            : liveCrawl;
        const sourceRecommendations = Array.isArray(
          analyticsDocument.recommendations,
        )
          ? analyticsDocument.recommendations
          : scoredDocument?.listings
            ? []
            : analytics.recommendations(100);
        if (!scoredDocument?.listings) {
          const analysisCacheKey = [
            analyticsDocument.generatedAt ||
              analyticsDocument.updatedAt ||
              "unknown",
            sourceRecommendations.length,
            Math.floor(Date.now() / 3_600_000),
          ].join(":");
          if (recommendationAnalysisCache.key !== analysisCacheKey) {
            recommendationAnalysisCache = {
              key: analysisCacheKey,
              value: new Map(
                sourceRecommendations.map((item) => [
                  item.token,
                  item.components ? item : analytics.analyzeListing(item.token),
                ]),
              ),
            };
          }
        }
        const payload = buildDashboardPayload({
          crawl: dashboardCrawl,
          analyticsDocument,
          listings: store.getListings(),
          recommendations: sourceRecommendations,
          recommendationAnalyses: recommendationAnalysisCache.value,
          scoredDocument,
          recentEvents: authorization.scopes?.includes("analytics:admin") ? logger.getRecent(40) : [],
          databaseMetrics,
        });
        const workingSet =
          typeof store.cacheStatus === "function"
            ? store.cacheStatus()
            : {
                cachedListings: store.getListings().length,
                totalListings: store.getListings().length,
                complete: true,
                authority: "json",
              };
        return sendJson(response, 200, {
          ...(authorization.scopes?.includes("analytics:admin") ? payload : neutralMarketData(payload)),
          overview: {
            ...payload.overview,
            storedListings: workingSet.totalListings,
            analyzedListings: payload.overview.storedListings,
            metricsScope: databaseMetrics
              ? "full-database"
              : workingSet.complete
                ? "complete"
                : "bounded-recent-working-set",
          },
          workingSet,
        });
      }

      if (request.method === "GET" && url.pathname === "/scores") {
        const document = await readScoredDocument();
        if (!document?.listings) {
          return sendJson(response, 404, {
            error: "scores-not-generated",
            message: "Run npm run score inside owj-market-analytics.",
          });
        }
        const offset = numberParam(
          url.searchParams.get("offset"),
          0,
          0,
          1_000_000,
        );
        const limit = numberParam(url.searchParams.get("limit"), 100, 1, 500);
        const query = (url.searchParams.get("query") || "")
          .trim()
          .toLocaleLowerCase("fa");
        const band = url.searchParams.get("band") || "all";
        const direction = url.searchParams.get("direction") === "asc" ? 1 : -1;
        const sort = url.searchParams.get("sort") || "recommendation";
        const numericValue = (item) =>
          ({
            rank: item.rank,
            recommendation: item.scores.recommendation,
            dealValue: item.scores.dealValue,
            modelValue: item.scores.modelValue,
            nearbyValue: item.scores.nearbyValue,
            localPosition: item.scores.localPosition,
            confidence: item.scores.confidence,
            dataQuality: item.scores.dataQuality,
            propertyQuality: item.scores.propertyQuality,
            risk: item.scores.risk,
            modelDiscountPct: item.valuation.modelDiscountPct,
            nearbyDiscountPct: item.valuation.nearbyDiscountPct,
            askingPrice: item.asking.askingPrice,
          })[sort] ?? item.scores.recommendation;
        const filtered = document.listings
          .filter((item) => band === "all" || item.scores.band === band)
          .filter(
            (item) =>
              !query ||
              `${item.title} ${item.token} ${item.neighborhood}`
                .toLocaleLowerCase("fa")
                .includes(query),
          )
          .sort((left, right) => {
            if (sort === "listing") {
              return (
                left.title.localeCompare(right.title, "fa") * direction ||
                left.rank - right.rank
              );
            }
            return (
              (numericValue(left) - numericValue(right)) * direction ||
              left.rank - right.rank
            );
          });
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          scoringVersion: document.scoringVersion,
          generatedAt: document.generatedAt,
          total: document.listings.length,
          filteredTotal: filtered.length,
          offset,
          limit,
          summary: document.summary,
          modelValidation: document.modelValidation,
          valuationValidation:
            document.valuationValidation ||
            document.summary?.valuationValidation,
          listings: neutralMarketData(filtered.slice(offset, offset + limit)),
        });
      }

      const scoreDetailMatch = url.pathname.match(
        /^\/score-details\/([A-Za-z0-9_-]+)$/,
      );
      if (request.method === "GET" && scoreDetailMatch) {
        const requested = scoreDetailMatch[1];
        const token = await resolveCatalogToken(requested);
        if (!token) return sendJson(response, 404, { error: "scored-listing-not-found" });
        const document = await readScoredDocument();
        if (!document?.listings) {
          return sendJson(response, 404, { error: "scores-not-generated" });
        }
        const fullListing =
          typeof store.scoredListingSnapshot === "function"
            ? await store.scoredListingSnapshot(token, {
                modelId: document.source?.modelId,
              })
            : null;
        const detail = buildScoreDetail(
          document,
          token,
          fullListing,
        );
        if (detail) {
          const current =
            typeof store.publicListing === "function"
              ? await store.publicListing(token, {
                  queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
                })
              : typeof store.getListing === "function"
                ? store.getListing(token)
                : null;
          if (current) {
            const [annotated] = await annotateListings([current]);
            detail.listingEvidence = {
              ...annotated.listingEvidence,
              score: describeListingEvidence(current, {
                ...detail.listing.scores,
                generatedAt: detail.generatedAt,
              }).score,
            };
          } else detail.listingEvidence = { score: { status: "unavailable" } };
        }
        return detail
          ? sendJson(response, 200, staffScoreDetail(detail, requested))
          : sendJson(response, 404, {
              error: "scored-listing-not-found",
              token: requested,
            });
      }

      if (
        request.method === "GET" &&
        url.pathname === "/score-analytics-data"
      ) {
        const [document, report] = await Promise.all([
          readScoredDocument(),
          readJson(config.paths.scoringReport, {}),
        ]);
        if (!document?.listings) {
          return sendJson(response, 404, { error: "scores-not-generated" });
        }
        return sendJson(response, 200, buildScoringAnalytics(document, report));
      }

      if (request.method === "GET" && url.pathname === "/score-workshop-data") {
        const document = await readScoredDocument();
        if (!document?.listings)
          return sendJson(response, 404, { error: "scores-not-generated" });
        return sendJson(response, 200, buildScoringWorkshop(document));
      }

      if (request.method === "GET" && url.pathname === "/model-versions") {
        if (typeof store.queryModelVersions !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        const kind = url.searchParams.get("kind") || undefined;
        const limit = numberParam(url.searchParams.get("limit"), 50, 1, 500);
        return sendJson(response, 200, {
          models: await store.queryModelVersions({ kind, limit }),
        });
      }

      if (request.method === "GET" && url.pathname === "/training-runs") {
        if (typeof store.queryTrainingRuns !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        const limit = numberParam(url.searchParams.get("limit"), 50, 1, 500);
        return sendJson(response, 200, {
          runs: await store.queryTrainingRuns({ limit }),
        });
      }

      if (request.method === "GET" && url.pathname === "/model-drift") {
        if (typeof store.queryDriftMetrics !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        const limit = numberParam(url.searchParams.get("limit"), 50, 1, 500);
        return sendJson(response, 200, {
          metrics: await store.queryDriftMetrics({ limit }),
        });
      }

      const modelPromotionMatch = url.pathname.match(
        /^\/model-versions\/([A-Za-z0-9_-]+)\/promote$/,
      );
      if (request.method === "POST" && modelPromotionMatch) {
        if (typeof store.promoteModel !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        return sendJson(response, 200, {
          model: await store.promoteModel(modelPromotionMatch[1]),
        });
      }

      if (
        request.method === "POST" &&
        url.pathname === "/model-versions/rollback"
      ) {
        if (typeof store.rollbackModel !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        const body = await readJsonBody(request);
        if (!["batch-price", "online-ridge"].includes(body.kind)) {
          throw Object.assign(
            new Error("kind must be batch-price or online-ridge"),
            { status: 400 },
          );
        }
        return sendJson(response, 200, {
          model: await store.rollbackModel(body.kind),
        });
      }

      const scoreHistoryMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/score-history$/,
      );
      if (request.method === "GET" && scoreHistoryMatch) {
        if (typeof store.listingScoreHistory !== "function")
          return sendJson(response, 503, { error: "mongodb-required" });
        const limit = numberParam(url.searchParams.get("limit"), 50, 1, 500);
        const token = await resolveCatalogToken(scoreHistoryMatch[1]);
        if (!token) return sendJson(response, 404, { error: "listing-not-found" });
        return sendJson(response, 200, {
          token: scoreHistoryMatch[1],
          scores: neutralMarketData(await store.listingScoreHistory(token, { limit })),
        });
      }

      if (request.method === "GET" && url.pathname === "/scoring-scenarios") {
        if (!scenarioModel)
          return sendJson(response, 503, { error: "mongodb-required" });
        const scenarios = await scenarioModel
          .find({ active: true })
          .sort({ updatedAt: -1 })
          .lean();
        return sendJson(response, 200, {
          scenarios: scenarios.map(plainScenario),
        });
      }

      if (request.method === "POST" && url.pathname === "/scoring-scenarios") {
        if (!scenarioModel)
          return sendJson(response, 503, { error: "mongodb-required" });
        const body = await readJsonBody(request);
        const scenario = scenarioDocument(
          body,
          await store.activeScoringVersion(),
        );
        const saved = await scenarioModel.create(scenario);
        return sendJson(response, 201, plainScenario(saved));
      }

      const scenarioUpdateMatch = url.pathname.match(
        /^\/scoring-scenarios\/([A-Za-z0-9_-]+)$/,
      );
      if (request.method === "PUT" && scenarioUpdateMatch) {
        if (!scenarioModel)
          return sendJson(response, 503, { error: "mongodb-required" });
        const filter = { scenarioId: scenarioUpdateMatch[1], active: true };
        const existing = await scenarioModel.findOne(filter).lean();
        if (!existing)
          return sendJson(response, 404, { error: "scenario-not-found" });
        const body = await readJsonBody(request);
        const scenario = scenarioDocument(
          body,
          await store.activeScoringVersion(),
          plainScenario(existing),
        );
        const saved = await scenarioModel.findOneAndReplace(filter, scenario, {
          returnDocument: "after",
          runValidators: true,
        });
        if (!saved)
          return sendJson(response, 404, { error: "scenario-not-found" });
        return sendJson(response, 200, plainScenario(saved));
      }

      const scenarioScoresMatch = url.pathname.match(
        /^\/scoring-scenarios\/([A-Za-z0-9_-]+)\/scores$/,
      );
      if (request.method === "GET" && scenarioScoresMatch) {
        const page = await scenarioPage(scenarioScoresMatch[1], listingQueryOptions(url, config.search?.queryMaxTimeMs));
        if (page.error) return sendJson(response, page.status, { error: page.error });
        return sendJson(response, 200, { ...page, listings: await annotateListings(page.listings) });
      }

      const listingScenarioScoresMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/scenario-scores$/,
      );
      if (request.method === "GET" && listingScenarioScoresMatch) {
        if (!scenarioModel)
          return sendJson(response, 503, { error: "mongodb-required" });
        const token = await resolveCatalogToken(listingScenarioScoresMatch[1]);
        if (!token) return sendJson(response, 404, { error: "listing-not-found" });
        const scoredDocument = await readScoredDocument();
        if (!scoredDocument?.listings)
          return sendJson(response, 404, { error: "scores-not-generated" });
        const scenarios = await scenarioModel
          .find({ active: true })
          .sort({ updatedAt: -1 })
          .lean();
        const scores = scenarios.flatMap((stored) => {
          const calculated = calculateScenario(scoredDocument, stored);
          const row = calculated.rows.find(
            (item) => item.token === token,
          );
          return row
            ? [
                {
                  scenarioId: calculated.scenarioId,
                  name: calculated.name,
                  rank: row.scenario.rank,
                  recommendation: row.scenario.recommendation,
                  band: row.scenario.band,
                  dealValue: row.scenario.dealValue,
                  propertyQuality: row.scenario.property.score,
                  neighborhoodScore: row.scenario.neighborhoodScore,
                },
              ]
            : [];
        });
        return sendJson(response, 200, { scores });
      }

      if (request.method === "GET" && url.pathname === "/scoring-report") {
        const report = await readJson(config.paths.scoringReport, null);
        return report
          ? sendJson(response, 200, authorization.scopes?.includes("analytics:admin") ? report : neutralMarketData(report))
          : sendJson(response, 404, { error: "scoring-report-not-generated" });
      }

      if (request.method === "POST" && url.pathname === "/crawl") {
        const result = await Promise.resolve(crawler.start());
        status = result.started ? 202 : 409;
        return sendJson(response, status, result);
      }

      if (request.method === "GET" && url.pathname === "/crawl") {
        return sendJson(response, 200, crawler.snapshot());
      }

      if (request.method === "POST" && url.pathname === "/area-crawl-jobs") {
        const body = await readJsonBody(request, 2_000);
        const areaId = Number(body.areaId);
        if (!Number.isInteger(areaId)) {
          return sendJson(response, 400, { error: "invalid-area-id" });
        }
        const result = await Promise.resolve(crawler.startAreaJob(areaId));
        const statusByReason = {
          "area-not-found": 404,
          "full-crawl-running": 409,
          "crawler-busy": 409,
          "platform-cooldown": 429,
          "area-job-cooldown": 429,
        };
        const statusCode =
          result.started || result.accepted
            ? 202
            : result.deduplicated &&
                result.reason === "area-job-already-running"
              ? 200
              : statusByReason[result.reason] || 409;
        return sendJson(response, statusCode, result);
      }

      const areaJobMatch = url.pathname.match(
        /^\/area-crawl-jobs\/([A-Za-z0-9-]+)$/,
      );
      if (request.method === "GET" && areaJobMatch) {
        const job = await Promise.resolve(crawler.getAreaJob(areaJobMatch[1]));
        return job
          ? sendJson(response, 200, { job })
          : sendJson(response, 404, { error: "area-job-not-found" });
      }

      if (request.method === "GET" && url.pathname === "/crawl-runs") {
        const limit = numberParam(url.searchParams.get("limit"), 20, 1, 200);
        const runs =
          typeof store.queryCrawlRuns === "function"
            ? await store.queryCrawlRuns({ limit })
            : [];
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          total: runs.length,
          runs,
        });
      }

      if (request.method === "GET" && url.pathname === "/crawl-coverage") {
        const areas = store.crawlQueue ? await store.crawlQueue.coverage() : [];
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          storage: store.crawlQueue ? "mongodb" : "legacy-json",
          configuredAreas: 168,
          attemptedAreas: areas.filter((area) => area.lastAttemptAt).length,
          areas,
          note: "Discovery completion is not proof of exhaustive market coverage; inspect stopReason.",
        });
      }

      if (request.method === "GET" && url.pathname === "/collection-summary") {
        if (!store.collectionSummary)
          return sendJson(response, 503, { error: "mongodb-required" });
        const since = new Date(
          url.searchParams.get("since") || Date.now() - 86_400_000,
        );
        if (!Number.isFinite(since.getTime()))
          return sendJson(response, 400, { error: "invalid-summary-date" });
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          ...(await store.collectionSummary(since)),
        });
      }

      const historyMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/history$/,
      );
      if (request.method === "GET" && historyMatch) {
        const limit = numberParam(url.searchParams.get("limit"), 50, 1, 100);
        const rawBefore = url.searchParams.get("before");
        const before = rawBefore ? new Date(rawBefore) : null;
        if (before && !Number.isFinite(before.getTime()))
          return sendJson(response, 400, { error: "invalid-history-date" });
        const token = await resolveCatalogToken(historyMatch[1]);
        if (!token || token.startsWith("kashano_")) return sendJson(response, 404, { error: "history-unavailable" });
        const [events, observations, propertyLinks] = await Promise.all([
          store.listingHistory(token, { limit, before }),
          typeof store.listingObservations === "function"
            ? store.listingObservations(token, { limit, before })
            : [],
          typeof store.propertyLinks === "function"
            ? store.propertyLinks(token)
            : [],
        ]);
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          token: historyMatch[1],
          ...(authorization.scopes?.includes("analytics:admin")
            ? { events, observations, propertyLinks }
            : neutralMarketData({ events, observations, propertyLinks })),
          propertyIdentity: propertyLinks.some(
            (link) => link.status === "confirmed",
          )
            ? "has-verified-links"
            : "unresolved",
          note: "New listing events count source advertisements, not verified unique properties. Candidate links are not confirmed reposts.",
        });
      }

      if (request.method === "GET" && url.pathname === "/listings") {
        const options = listingQueryOptions(url, config.search?.queryMaxTimeMs);
        const {
          offset,
          limit,
          districts,
          area,
          city,
          category,
          advertiserType,
        } = options;
        if (typeof store.queryListings === "function") {
          const result = await store.queryListings(options);
          return sendJson(
            response,
            200,
            {
              schemaVersion: "1.0.0",
              generatedAt: new Date().toISOString(),
              total: result.total,
              offset,
              limit,
              hasMore: offset + result.listings.length < result.total,
              listings: await annotateListings(result.listings, { webService }),
            },
            { maximumBytes: 1_048_576 },
          );
        }
        const all = store.getListings().filter((listing) => {
          const matchesDistrict =
            !districts.length ||
            districts.some(
              (district) =>
                listing.district === district ||
                listing.neighborhood === district ||
                listing.crawlPartition?.area?.name === district ||
                listing.crawlPartition?.area?.slug === district ||
                listing.crawlPartition?.area?.municipalDistricts?.includes(
                  Number(district),
                ),
            );
          const partitionArea = listing.crawlPartition?.area;
          const matchesArea =
            !area ||
            [
              partitionArea?.slug,
              partitionArea?.name,
              String(partitionArea?.id),
            ]
              .filter(Boolean)
              .includes(area);
          const matchesCategory =
            !category ||
            listing.crawlPartition?.category === category ||
            listing.subcategory === category;
          const matchesAdvertiser =
            !advertiserType || listing.advertiserType === advertiserType;
          return (
            matchesDistrict &&
            matchesArea &&
            matchesCategory &&
            matchesAdvertiser
          );
        });
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          generatedAt: new Date().toISOString(),
          total: all.length,
          offset,
          limit,
          hasMore:
            offset + Math.min(limit, Math.max(0, all.length - offset)) <
            all.length,
          listings: await annotateListings(all.slice(offset, offset + limit), { webService }),
        });
      }

      const publicListingMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)$/,
      );
      if (request.method === "GET" && publicListingMatch) {
        const listing =
          typeof store.publicListing === "function"
            ? await store.publicListing(publicListingMatch[1], {
                queryMaxTimeMs: config.search?.queryMaxTimeMs || 2_000,
              })
            : store.getListing(publicListingMatch[1]);
        return listing
          ? sendJson(response, 200, (await annotateListings([listing], { webService }))[0], {
              maximumBytes: 1_048_576,
            })
          : sendJson(response, 404, {
              error: "listing-not-found",
              token: publicListingMatch[1],
            });
      }

      const refetchListingMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/refetch$/,
      );
      if (request.method === "POST" && refetchListingMatch) {
        try {
          const result = await crawler.refetchListing(refetchListingMatch[1]);
          return result
            ? sendJson(response, 200, {
                changed: result.changed,
                listing: (await annotateListings([result.listing], { includeProvider: authorization.scopes?.includes("analytics:admin") }))[0],
              })
            : sendJson(response, 404, {
                error: "listing-not-found",
                token: refetchListingMatch[1],
              });
        } catch (error) {
          logger.warn(
            "http.listing.refetch.failed",
            "Manual public listing refetch failed",
            {
              token: refetchListingMatch[1],
              status: error.status ?? null,
              error: error.message,
            },
          );
          return sendJson(response, error.status === 404 ? 404 : 502, {
            error: "listing-refetch-failed",
            message: error.message,
          });
        }
      }

      const nearbyMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/nearby-places$/,
      );
      if (request.method === "POST" && nearbyMatch) {
        const listing = store.getListing(nearbyMatch[1]);
        if (!listing)
          return sendJson(response, 404, { error: "listing-not-found" });
        try {
          const nearbyPlaces = await fetchNearbyPlaces({
            latitude: listing.coordinates?.latitude,
            longitude: listing.coordinates?.longitude,
            apiKey: config.neshanServiceKey,
            radiusMeters: config.neshanNearbyRadiusMeters,
            resultsPerLayer: config.neshanNearbyResultsPerLayer,
          });
          const updated = await store.updateNearbyPlaces(
            listing.token,
            nearbyPlaces,
          );
          return sendJson(response, 200, {
            nearbyPlaces,
            listing: externalListing(updated, { includeProvider: authorization.scopes?.includes("analytics:admin") }),
          });
        } catch (error) {
          logger.warn(
            "http.listing.nearby.failed",
            "Nearby place lookup failed",
            { token: listing.token, error: error.message },
          );
          const missingKey = error.code === "missing-api-key";
          return sendJson(response, missingKey ? 503 : 502, {
            error: missingKey
              ? "neshan-services-not-configured"
              : "nearby-place-lookup-failed",
            message: error.message,
          });
        }
      }

      const locationMatch = url.pathname.match(
        /^\/locations(?:\/([a-z0-9-]+))?$/i,
      );
      if (request.method === "GET" && locationMatch) {
        const scoredDocument = await readScoredDocument();
        const view = buildLocationView({
          identifier: locationMatch[1] || "iran",
          listings: store.getListings(),
          scoredListings: scoredDocument?.listings || [],
          workingSet:
            typeof store.cacheStatus === "function"
              ? store.cacheStatus()
              : null,
        });
        return view
          ? sendJson(response, 200, neutralMarketData(view))
          : sendJson(response, 404, {
              error: "location-not-found",
              identifier: locationMatch[1],
            });
      }

      const listingMatch = url.pathname.match(
        /^\/listings\/([A-Za-z0-9_-]+)\/analysis$/,
      );
      if (request.method === "GET" && listingMatch) {
        const token = await resolveCatalogToken(listingMatch[1]);
        const analysis = token && analytics.analyzeListing(token);
        if (!analysis)
          return sendJson(response, 404, {
            error: "listing-not-found",
            token: listingMatch[1],
          });
        return sendJson(response, 200, neutralMarketData(analysis));
      }

      if (request.method === "GET" && url.pathname === "/areas") {
        const workingSet =
          typeof store.cacheStatus === "function" ? store.cacheStatus() : null;
        return sendJson(response, 200, {
          schemaVersion: "1.1.0",
          generatedAt: new Date().toISOString(),
          spatialCellSizeMeters: analytics.spatialCellSizeMeters,
          workingSet,
          metricsScope:
            workingSet?.complete === false
              ? "bounded-recent-working-set"
              : "complete",
          areas: analytics.spatialMetrics(),
        });
      }

      const areaMatch = url.pathname.match(/^\/areas\/(.+)$/);
      if (request.method === "GET" && areaMatch) {
        const areaId = decodeURIComponent(areaMatch[1]);
        const workingSet =
          typeof store.cacheStatus === "function" ? store.cacheStatus() : null;
        return sendJson(response, 200, {
          schemaVersion: "1.1.0",
          generatedAt: new Date().toISOString(),
          areaId,
          workingSet,
          metricsScope:
            workingSet?.complete === false
              ? "bounded-recent-working-set"
              : "complete",
          metrics: analytics
            .spatialMetrics()
            .filter((item) => item.area.id === areaId),
        });
      }

      if (request.method === "GET" && url.pathname === "/recommendations") {
        const limit = numberParam(url.searchParams.get("limit"), 20, 1, 100);
        const workingSet =
          typeof store.cacheStatus === "function" ? store.cacheStatus() : null;
        return sendJson(response, 200, {
          schemaVersion: "1.0.0",
          generatedAt: new Date().toISOString(),
          disclaimer:
            "Experimental market ranking only; not investment advice.",
          workingSet,
          metricsScope:
            workingSet?.complete === false
              ? "bounded-recent-working-set"
              : "complete",
          recommendations: neutralMarketData(analytics.recommendations(limit)),
        });
      }

      if (request.method === "GET" && url.pathname === "/analytics") {
        return sendJson(
          response,
          200,
          neutralMarketData(await readJson(config.paths.analytics, analytics.publicSnapshot())),
        );
      }

      if (request.method === "GET" && url.pathname === "/events") {
        const limit = numberParam(url.searchParams.get("limit"), 100, 1, 500);
        return sendJson(response, 200, { events: authorization.scopes?.includes("analytics:admin") ? logger.getRecent(limit) : [] });
      }

      if (
        request.method === "GET" &&
        url.pathname === "/schemas/public-listing"
      ) {
        const schema = JSON.parse(
          await readFile(
            new URL(
              "../../schemas/public-listing.schema.json",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        return sendJson(response, 200, schema);
      }

      if (
        request.method === "GET" &&
        url.pathname === "/schemas/scoring-ready"
      ) {
        const schema = JSON.parse(
          await readFile(
            new URL("../../schemas/scoring-ready.schema.json", import.meta.url),
            "utf8",
          ),
        );
        return sendJson(response, 200, schema);
      }

      if (
        request.method === "GET" &&
        url.pathname === "/schemas/scored-listings"
      ) {
        const schema = JSON.parse(
          await readFile(
            new URL(
              "../../schemas/scored-listings.schema.json",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        return sendJson(response, 200, schema);
      }

      if (
        request.method === "GET" &&
        url.pathname === "/schemas/buyer-match-request"
      ) {
        const schema = JSON.parse(
          await readFile(
            new URL(
              "../../schemas/buyer-match-request.schema.json",
              import.meta.url,
            ),
            "utf8",
          ),
        );
        return sendJson(response, 200, schema);
      }

      const isDashboardRoute = dashboardRoute(url.pathname);
      if (request.method === "GET" && isDashboardRoute) {
        const sent = await sendStatic(
          response,
          new URL("../../public/index.html", import.meta.url),
          STATIC_TYPES[".html"],
        );
        if (sent) return;
        return sendJson(response, 503, {
          error: "dashboard-not-built",
          message: "Run npm run dashboard:build inside owj-market-analytics.",
        });
      }

      if (
        (request.method === "GET" || request.method === "HEAD") &&
        PUBLIC_DASHBOARD_FILE.test(url.pathname)
      ) {
        const extension = url.pathname.match(/\.[A-Za-z0-9]+$/)?.[0] || "";
        const sent = await sendStatic(
          response,
          new URL(`../../public${url.pathname}`, import.meta.url),
          STATIC_TYPES[extension] || "application/octet-stream",
          url.pathname.startsWith("/assets/")
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        );
        if (sent) return;
      }

      return sendJson(response, 404, {
        error: "not-found",
        method: request.method,
        path: url.pathname,
        routes: [
          "GET /health",
          "GET /dashboard",
          "GET /scores",
          "GET /score-details/:token",
          "GET /score-analytics-data",
          "GET /score-workshop-data",
          "GET /buyer-matches/options",
          "POST /buyer-matches/search",
          "GET /ai/voice/status",
          "POST /ai/voice/catalog-filters",
          "POST /ai/voice/speech",
          "GET /scoring-report",
          "POST /crawl",
          "GET /crawl",
          "POST /area-crawl-jobs",
          "GET /area-crawl-jobs/:jobId",
          "GET /crawl-runs",
          "GET /crawl-coverage",
          "GET /collection-summary",
          "GET /listings/:token/history",
          "GET /listings",
          "GET /listings/:token/analysis",
          "GET /areas",
          "GET /areas/:areaId",
          "GET /recommendations",
          "GET /analytics",
          "GET /events",
          "GET /schemas/public-listing",
          "GET /schemas/scoring-ready",
          "GET /schemas/scored-listings",
        ],
      });
    } catch (error) {
      if (isCatalogPath(originalPath)) {
        const status = [400, 401, 403, 404, 429, 502].includes(error.status) ? error.status : 503;
        logger.warn("catalog.request.failed", "Catalog request failed", {
          requestId, status, operation: parseCatalogRequest(url)?.mode,
          reason: error.code === 50 ? "query-timeout" : error.name,
        });
        return sendJson(response, status, { error: "catalog-request-failed", requestId }, { sameOrigin: true });
      }
      if (isKashanoPath(originalPath)) {
        return kashanoUnavailable(response, logger, requestId, originalPath, error);
      }
      if (originalPath === DIVAR_ACCOUNTS_PATH) {
        if (error.code === 11000)
          return sendJson(response, 409, { error: "already-registered" });
        const status =
          error.code === "invalid-origin"
            ? 403
            : [400, 413].includes(error.status)
              ? error.status
              : 503;
        logger.warn(
          "analytics.numbers.failed",
          "Number management request failed",
          { requestId, status },
        );
        return sendJson(response, status, {
          error: "number-management-failed",
          requestId,
        });
      }
      if (originalPath === "/analytics-push") {
        const status = [400, 401, 403, 404, 409, 413, 429].includes(
          error.status,
        )
          ? error.status
          : 503;
        logger.warn(
          "analytics.push.failed",
          "Market notification request failed",
          { requestId, status },
        );
        return sendJson(response, status, { error: "push-failed", requestId });
      }
      if (
        originalPath === DIVAR_CONNECTION_PATH ||
        originalPath === DIVAR_CALLBACK_PATH
      ) {
        logger.warn(
          "divar.connection.failed",
          "Divar connection request failed",
          { requestId },
        );
        if (error.code === "invalid-origin")
          return sendJson(response, 403, { error: "invalid-origin" });
        if (error.status === 400)
          return sendJson(response, 400, { error: "invalid-json" });
        if (error.status === 413)
          return sendJson(response, 413, { error: "request-too-large" });
        return sendJson(response, 503, {
          error: "divar-temporarily-unavailable",
        });
      }
      const privateContactFailure = [
        DIVAR_PRIVATE_CONTACT_PATH,
        DIVAR_PRIVATE_LOGIN_PATH,
        DIVAR_PRIVATE_VERIFY_PATH,
        DIVAR_PRIVATE_LOOKUP_PATH,
      ].includes(originalPath);
      if (privateContactFailure) {
        logger.warn(
          "divar.private-contact.failed",
          "Private Divar contact request failed",
          {
            requestId,
            path: originalPath,
            reason: contactFailureReason(error),
            upstreamStatus: Number.isInteger(error.upstreamStatus)
              ? error.upstreamStatus
              : null,
          },
        );
        if (error.code === "invalid-origin")
          return sendJson(response, 403, { error: "invalid-origin" });
        if (error.status === 400)
          return sendJson(response, 400, { error: "invalid-json" });
        if (error.status === 413)
          return sendJson(response, 413, { error: "request-too-large" });
        if (error.message === "DIVAR_LOGIN_REJECTED")
          return sendJson(response, 401, { error: "divar-login-rejected" });
        if (error.message === "DIVAR_CAPTCHA_REQUIRED")
          return sendJson(response, 409, { error: "divar-captcha-required" });
        if (error.message === "DIVAR_ACCESS_BLOCKED")
          return sendJson(response, 429, { error: "divar-access-blocked" });
        if (
          error.message === "INVALID_PHONE" ||
          error.message === "INVALID_LOGIN_INPUT" ||
          error.message === "INVALID_CONTACT_INPUT"
        ) {
          return sendJson(response, 400, { error: "invalid-divar-input" });
        }
        return sendJson(response, 502, {
          error: "divar-private-contact-unavailable",
        });
      }
      logger.error("http.failure", "JSON API request failed", {
        requestId,
        method: request.method,
        path: url.pathname,
        error: error.stack || error.message,
      });
      const errorStatus =
        Number.isInteger(error.status) &&
        error.status >= 400 &&
        error.status < 600
          ? error.status
          : 500;
      return sendJson(response, errorStatus, {
        error:
          errorStatus === 500
            ? "internal-error"
            : error.code || "invalid-request",
        message: errorStatus === 500 ? undefined : error.message,
        requestId,
      });
    }
  });
  if (collector) server.once("close", () => void collector.close());
  return server;
}
