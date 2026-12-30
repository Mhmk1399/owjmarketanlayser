import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { FeedError } from "./identity.js";
import { privateSettings } from "./privateRecords.js";

const selector = { _id: "service" };
const limits = { maxTimeMS: 2000, timeoutMS: 3000 };
const publicFields = { status: 1, source: 1, updatedAt: 1, checkedAt: 1, expiresAt: 1, httpStatus: 1, _id: 0 };
const authBlocks = new Set(["access-denied", "token-required", "token-revoked", "subscription-unconfirmed", "token-store-unavailable"]);
const statuses = new Set(["missing", "pending", "accepted", "rejected", "revoked", "unavailable"]);
const iso = value => value instanceof Date && Number.isFinite(+value) ? value.toISOString() : null;

export function normalizeKashanoToken(value) {
  if (typeof value !== "string" || value.length > 8224 || /[\r\n]/.test(value)) return null;
  const token = value.trim().replace(/^Bearer +/i, "");
  return /^[!-~]{1,8192}$/.test(token) && !/^Bearer$/i.test(token) ? token : null;
}

// An expiry hint is useful to operators. Only the provider's HTTP response
// can mark a credential accepted. Never persist or return the decoded claims.
function expiry(token) {
  const parts = token?.split(".");
  if (parts?.length !== 3) return null;
  try {
    const { exp } = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const date = new Date(Number.isFinite(exp) ? exp * 1000 : typeof exp === "string" ? exp : NaN);
    return iso(date) ? date : null;
  } catch {
    return null;
  }
}

function summary(row, canUpdate = true) {
  let status = row ? (statuses.has(row.status) ? row.status : "unavailable") : "missing";
  const expiresAt = iso(row?.expiresAt);
  if (expiresAt && +row.expiresAt <= Date.now() && ["pending", "accepted", "rejected"].includes(status)) status = "expired";
  return {
    status, source: ["worker", "dashboard"].includes(row?.source) ? row.source : null,
    updatedAt: iso(row?.updatedAt), checkedAt: iso(row?.checkedAt), expiresAt,
    httpStatus: Number.isInteger(row?.httpStatus) ? row.httpStatus : null, canUpdate,
  };
}

function collection(connection, { database }) {
  const prefix = connection.db.databaseName === database ? "kashano_private_" : "";
  return connection.getClient().db(database).collection(prefix + "tokens");
}

const aad = (config, revision) => Buffer.from(JSON.stringify(["kashano", 1, config.database, "service-token", revision]));

function seal(config, revision, token) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", config.key, iv);
  cipher.setAAD(aad(config, revision));
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

function open(config, row) {
  const bytes = Buffer.from(row.encrypted, "base64");
  const decipher = createDecipheriv("aes-256-gcm", config.key, bytes.subarray(0, 12));
  decipher.setAAD(aad(config, row.revision));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
}

export async function kashanoTokenStatus(connection, env = process.env) {
  try {
    const tokens = collection(connection, privateSettings(connection.db.databaseName, env));
    return summary(await tokens.findOne(selector, { ...limits, projection: publicFields }));
  } catch {
    return summary({ status: "unavailable" }, false);
  }
}

export async function updateKashanoToken(connection, body, actor, env = process.env) {
  const token = body?.action === "replace" ? normalizeKashanoToken(body.token) : null;
  if (typeof actor !== "string" || !actor || actor.length > 200 ||
      !(token && Object.keys(body).length === 2 || body?.action === "revoke" && Object.keys(body).length === 1)) {
    throw Object.assign(new Error("invalid-token-input"), { status: 400, code: "invalid-token-input" });
  }
  try {
    const config = privateSettings(connection.db.databaseName, env);
    const revision = randomUUID();
    const row = {
      ...selector, revision, source: "dashboard", updatedBy: actor, updatedAt: new Date(),
      status: token ? "pending" : "revoked", expiresAt: expiry(token),
      ...(token && { encrypted: seal(config, revision, token) }),
    };
    // Keep a durable tombstone on revocation. Deleting the document would
    // silently reactivate the old environment secret on the next restart.
    await collection(connection, config).replaceOne(selector, row, { ...limits, upsert: true, writeConcern: { w: "majority" } });
    return summary(row);
  } catch {
    throw Object.assign(new Error("token-store-unavailable"), { status: 503, code: "token-store-unavailable" });
  }
}

export function workerTokenStore(connection, { privateStore, token, device }, { preview = false } = {}) {
  const tokens = collection(connection, privateStore);
  const environment = normalizeKashanoToken(token);
  // The API never needs the worker's environment token. Only publish its
  // status and a keyed internal revision so stale requests cannot update it.
  const revision = createHmac("sha256", privateStore.key)
    .update(JSON.stringify(["kashano-worker", environment, device])).digest("hex");
  let lastAttempt;
  return {
    async initialize() {
      const current = await tokens.findOne(selector, { ...limits, projection: { source: 1, revision: 1 } });
      if (current && (current.source !== "worker" || current.revision === revision)) return;
      const fields = {
        source: "worker", revision, status: environment ? "pending" : "missing",
        updatedAt: new Date(), expiresAt: expiry(environment), checkedAt: null, httpStatus: null,
      };
      if (current) {
        await tokens.updateOne({ ...selector, source: "worker", revision: current.revision }, { $set: fields }, limits);
      } else {
        await tokens.updateOne(selector, { $setOnInsert: fields }, { ...limits, upsert: true });
      }
    },
    async current() {
      try {
        const row = await tokens.findOne(selector, limits);
        lastAttempt = row?.revision;
        if (row?.status === "revoked") throw new FeedError("token-revoked", 1800000);
        if (row?.source === "dashboard") {
          try {
            return { token: open(privateStore, row), revision: row.revision };
          } catch {
            if (!preview) await tokens.updateOne({ ...selector, revision: row.revision }, { $set: { status: "unavailable" } }, limits);
            throw new FeedError("token-store-unavailable", 60000);
          }
        }
        if ((!preview || row) && (row?.source !== "worker" || row.revision !== revision)) throw new Error();
        if (!environment) throw new FeedError("token-required", 1800000);
        return { token: environment, revision };
      } catch (error) {
        if (error instanceof FeedError) throw error;
        throw new FeedError("token-store-unavailable", 60000);
      }
    },
    async report(requestRevision, httpStatus) {
      if (preview) return;
      const result = await tokens.updateOne({ ...selector, revision: requestRevision }, {
        $set: { status: httpStatus === 401 || httpStatus === 403 ? "rejected" : "accepted", checkedAt: new Date(), httpStatus },
      }, limits).catch(() => { throw new FeedError("token-store-unavailable", 60000); });
      if (!result.matchedCount) throw new FeedError("token-changed", 1000);
    },
    async resume(feed) {
      // Only a new pending credential may end an authentication backoff.
      // Never interrupt another owner, a quota cooldown or nextRequest.
      if (feed?.status !== "blocked" || !authBlocks.has(feed.reason)) return false;
      const pending = await tokens.findOne({ ...selector, status: "pending" }, { ...limits, projection: { revision: 1 } });
      if (!pending || pending.revision === lastAttempt) return false;
      const now = new Date();
      const result = await connection.db.collection("kashano_state").updateOne({
        _id: "feed", status: "blocked", reason: feed.reason, leaseUntil: { $lte: now }, nextPoll: feed.nextPoll,
      }, { $min: { nextPoll: now } }, limits);
      return result.modifiedCount === 1;
    },
  };
}
