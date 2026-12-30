import { privateSettings } from "../src/kashano/privateRecords.js";
import { normalizeKashanoToken } from "../src/kashano/tokenStore.js";
import { validateAnalyticsDatabaseTarget } from "../src/storage/analyticsDatabasePlan.js";

export function settings(env, mode) {
  const number = (key, fallback, min, max) => {
    const n = Number(env[key] ?? fallback);
    if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`Invalid ${key} (expected ${min}..${max})`);
    return n;
  };
  const writes = mode === "start" || mode === "once";
  const standalonePreview = mode === "preview" && !env.MONGODB_URI;
  const token = normalizeKashanoToken(env.KASHANO_AUTH_TOKEN);
  const device = env.KASHANO_DEV_ID?.trim();
  if ((writes || mode === "preview") && !/^[!-~]{1,8192}$/.test(device ?? "")) throw new Error("Provide KASHANO_DEV_ID");
  if (standalonePreview && !token) throw new Error("Provide KASHANO_AUTH_TOKEN for standalone preview");
  const currency = env.KASHANO_PRICE_UNIT?.trim().toUpperCase() || "TOMAN";
  if (!["TOMAN", "RIAL"].includes(currency)) throw new Error("KASHANO_PRICE_UNIT must be TOMAN or RIAL");
  if (writes && env.KASHANO_ENABLED !== "true") throw new Error("Set KASHANO_ENABLED=true to permit live ingestion");
  if (mode !== "preview" && !env.MONGODB_URI) throw new Error("MONGODB_URI must point to a MongoDB replica set");
  const database = standalonePreview ? null : validateAnalyticsDatabaseTarget(env.MONGODB_DB_NAME);
  const privateStore = database && (writes || mode === "preview" || env.KASHANO_PRIVATE_DB || env.KASHANO_PRIVATE_KEY || mode === "detail" || mode === "coverage" || mode === "prepare-scores")
    ? privateSettings(database, env) : null;
  return {
    token, device, currency, privateStore, database,
    mongoUri: env.MONGODB_URI,
    batchSize: number("KASHANO_BATCH_SIZE", 50, 2, 100),
    pages: number("KASHANO_PAGES_PER_CYCLE", 3, 2, 20),
    details: number("KASHANO_DETAILS_PER_CYCLE", 40, 1, 200),
    backlog: number("KASHANO_MAX_PENDING", 2000, 100, 50000),
    pollMs: number("KASHANO_POLL_SECONDS", 60, 10, 3600) * 1000,
    refreshMs: number("KASHANO_REFRESH_HOURS", 24, 1, 720) * 3600000,
    requestsPerMinute: number("KASHANO_REQUESTS_PER_MINUTE", 20, 2, 60),
    timeoutMs: number("KASHANO_TIMEOUT_SECONDS", 20, 3, 45) * 1000,
    attempts: number("KASHANO_DETAIL_ATTEMPTS", 5, 1, 12),
    healthPort: number("KASHANO_HEALTH_PORT", 4570, 1024, 65535),
  };
}
