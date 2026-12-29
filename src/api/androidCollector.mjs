import { divarScope } from "../collector/listingSource.js";
import { randomUUID, timingSafeEqual } from "node:crypto";

const ROOT = "/api/internal/collector/";
const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;
const LEASE_SECONDS = 300;
const QUERY = { maxTimeMS: 2000 };
const FAILED = new Set(["listing_unavailable", "phone_unavailable", "ambiguous_phone",
  "ambiguous_button", "tap_failed"]);
const PAUSED = new Set(["verification", "rate_limit", "try_later", "device_error"]);
const eligible = { ...divarScope, advertiserType: "personal", "lifecycle.status": "active", contactPhone: null };

function authenticate(header, key) {
  const given = Buffer.from(header || "");
  const expected = Buffer.from("Bearer " + key);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function parseResult(body, now) {
  if (typeof body?.token !== "string" || !TOKEN.test(body.token)) return null;
  const { status, phone, extractedAt, reason, retryAfter } = body;
  if (status === "success") {
    if (typeof phone !== "string" || !/^0[1-9][0-9]{9}$/.test(phone) ||
        typeof extractedAt !== "string" ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}(Z|\+00:00)$/.test(extractedAt)) return null;
    const date = new Date(extractedAt);
    if (!Number.isFinite(date.getTime()) || date.toISOString() !== extractedAt.replace("+00:00", "Z") ||
        Math.abs(now - date) > 600_000) return null;
    return { status: "completed", contactPhone: phone, contactFetchedAt: date };
  }
  if (phone !== undefined || extractedAt !== undefined) return null;
  if (status === "failed" && FAILED.has(reason)) return { status, reason };
  if (status === "cooldown" && PAUSED.has(reason) &&
      Number.isInteger(retryAfter) && retryAfter >= 60 && retryAfter <= 86400) {
    return { status, reason, retryAfter, availableAt: new Date(now.getTime() + retryAfter * 1000) };
  }
  return null;
}

// Analytics owns public listings. Only the private queue stores results and leases.
export class CollectorQueue {
  constructor(listings, jobs, excluded = {}) {
    this.listings = listings;
    this.jobs = jobs;
    this.excluded = excluded;
    this.cursor = null;
    this.refilling = null;
  }

  async init() {
    await this.jobs.createIndex({ advertiserType: 1, availableAt: 1, _id: 1 },
      { name: "collector_ready", partialFilterExpression: { availableAt: { $exists: true } } });
  }

  async refill() {
    const after = this.cursor;
    const filter = { ...eligible, ...this.excluded };
    if (after) {
      filter.$or = [
        { lastSeenAt: { $lt: after.lastSeenAt } },
        { lastSeenAt: after.lastSeenAt, token: { $gt: after.token } },
      ];
    }
    const rows = await this.listings.find(filter, {
      ...QUERY, projection: { _id: 0, token: 1, lastSeenAt: 1 },
    }).sort({ lastSeenAt: -1, token: 1 }).limit(50).toArray();
    const writes = rows.filter(row => typeof row.token === "string" && TOKEN.test(row.token))
      .map(({ token }) => ({
        updateOne: {
          filter: { _id: token },
          update: { $setOnInsert: { token, advertiserType: "personal", status: "pending",
            availableAt: new Date(), contactPhone: null, contactFetchedAt: null } },
          upsert: true,
        },
      }));
    if (writes.length) await this.jobs.bulkWrite(writes, { ordered: false });
    this.cursor = rows.length === 50 ? rows.at(-1) : null;
  }

  async claim(limit) {
    const tasks = [];
    let scanned = false;
    // Bound the effort per poll even when many listings have expired.
    for (let i = 0; i < limit + 10 && tasks.length < limit; i++) {
      const now = new Date();
      const leaseId = randomUUID();
      const until = new Date(now.getTime() + LEASE_SECONDS * 1000);
      const job = await this.jobs.findOneAndUpdate(
        { advertiserType: "personal", availableAt: { $lte: now } },
        { $set: { leaseId, availableAt: until, status: "pending" }, $unset: { reason: "", retryAfter: "" } },
        { ...QUERY, sort: { availableAt: 1, _id: 1 }, returnDocument: "after",
          projection: { token: 1 }, includeResultMetadata: false },
      );
      if (!job) {
        if (scanned) break;
        scanned = true;
        this.refilling ??= this.refill().finally(() => { this.refilling = null; });
        await this.refilling;
        continue;
      }
      const active = await this.listings.findOne(
        { ...eligible, token: job.token, $and: [this.excluded] },
        { ...QUERY, projection: { _id: 1 } },
      );
      if (!active) {
        await this.jobs.deleteOne({ _id: job._id, leaseId });
        continue;
      }
      tasks.push({ token: job.token, advertiserType: "personal", leaseId });
    }
    return { tasks, leaseSeconds: LEASE_SECONDS };
  }

  async submit(token, leaseId, result, now) {
    const unset = { leaseId: "" };
    if (result.status !== "cooldown") unset.availableAt = "";
    const update = await this.jobs.updateOne(
      { _id: token, leaseId, availableAt: { $gt: now } },
      { $set: { ...result, receipt: leaseId, updatedAt: now }, $unset: unset }, QUERY,
    );
    if (update.matchedCount) return true;
    // A lost response can be replayed, but cannot change or extend a result.
    const { availableAt, ...stable } = result;
    return Boolean(await this.jobs.findOne({ _id: token, receipt: leaseId, ...stable },
      { ...QUERY, projection: { _id: 1 } }));
  }
}

function send(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "private, no-store" });
  response.end(JSON.stringify(data));
}

export function createCollector({ store, readJsonBody, env = process.env }) {
  if (env.ANDROID_COLLECTOR_ENABLED !== "true") return null;
  const key = env.COLLECTOR_API_KEY;
  const uri = env.COLLECTOR_MONGODB_URI;
  if (!store.mongo || !uri || !key || !/^[!-~]{32,256}$/.test(key)) {
    throw new Error("Android collector needs MongoDB mode, a private MongoDB URI and a dedicated API key");
  }
  const client = new store.mongo.mongo.MongoClient(uri, {
    maxPoolSize: 4, serverSelectionTimeoutMS: 3000, socketTimeoutMS: 5000,
  });
  const db = client.db();
  if (db.databaseName === "test" || db.databaseName === store.mongo.connection.name) {
    throw new Error("Specify a separate private collector database in COLLECTOR_MONGODB_URI");
  }
  const queue = new CollectorQueue(store.listingModel.collection, db.collection("contacts"), store.catalogTokenFilter);
  let initialization;
  function initialize() {
    initialization ??= queue.init().catch(error => { initialization = null; throw error; });
    return initialization;
  }

  return {
    close: () => client.close(),
    async handle(request, response, url) {
      if (!authenticate(request.headers.authorization, key)) {
        return send(response, 401, { error: "unauthorized" });
      }
      try {
        if (url.pathname === ROOT + "next-task") {
          if (request.method !== "GET") return send(response, 405, { error: "method" });
          const limit = url.searchParams.get("limit") ?? "10";
          const type = url.searchParams.get("advertiserType") ?? "personal";
          if (!/^([1-9]|10)$/.test(limit) || type !== "personal") {
            return send(response, 400, { error: "invalid-query" });
          }
          await initialize();
          return send(response, 200, await queue.claim(Number(limit)));
        }
        if (url.pathname !== ROOT + "submit-result") return send(response, 404, { error: "unknown-route" });
        if (request.method !== "POST") return send(response, 405, { error: "method" });
        if (request.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
          return send(response, 415, { error: "json-required" });
        }
        const lease = request.headers["x-collector-lease"];
        const body = await readJsonBody(request, 2048);
        const now = new Date();
        const result = parseResult(body, now);
        if (!result || !/^[a-f0-9-]{36}$/.test(lease || "")) {
          return send(response, 400, { error: "invalid-result" });
        }
        await initialize();
        if (!await queue.submit(body.token, lease, result, now)) {
          return send(response, 409, { error: "lease-conflict" });
        }
        return send(response, 200, { ok: true });
      } catch (error) {
        if ([400, 413].includes(error.status)) return send(response, error.status, { error: "invalid-body" });
        return send(response, 503, { error: "collector-unavailable" });
      }
    },
  };
}
