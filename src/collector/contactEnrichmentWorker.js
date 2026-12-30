import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { activeScoreFilter, poolQuality } from "../scoring/activeScore.js";
import { divarScope } from "./listingSource.js";
import { expirePoolSessions, lookupContactWithPool, poolAvailable } from "./divarPoolManager.js";

const maxTimeMS = 5_000;
const leaseTime = 120_000;

// Score and lifecycle checks happen before the account budget is reserved.
// A short claim prevents duplicate work by overlapping crawler processes.
async function claimListing(store, now) {
  const active = await store.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
    .select({ modelId: 1 }).maxTimeMS(maxTimeMS).lean();
  if (!active?.modelId) return null;
  const eligible = {
    ...divarScope, ...store.catalogTokenFilter, ...poolQuality,
    "lifecycle.status": "active", advertiserType: "personal", contactPhone: null,
    $or: [{ contactRetryAt: null }, { contactRetryAt: { $lte: now } }],
  };
  const [candidate] = await store.listingModel.aggregate([
    { $match: eligible },
    { $sort: { lastSeenAt: -1, token: 1 } },
    { $project: { token: 1 } },
    { $lookup: {
      from: store.listingScoreModel.collection.name, localField: "token", foreignField: "token", as: "score",
      pipeline: [
        { $match: activeScoreFilter(active.modelId) },
        { $limit: 1 }, { $project: { _id: 1 } },
      ],
    } },
    { $match: { "score.0": { $exists: true } } },
    { $limit: 1 },
  ]).option({ maxTimeMS });
  if (!candidate || !/^[A-Za-z0-9_-]{1,200}$/.test(candidate.token) || candidate.token.startsWith("kashano_")) return null;
  const contactLeaseId = randomUUID();
  const result = await store.listingModel.updateOne({ ...eligible, _id: candidate._id }, {
    $set: { contactLeaseId, contactRetryAt: new Date(+now + leaseTime) },
  }, { maxTimeMS });
  return result.matchedCount ? { ...candidate, contactLeaseId } : null;
}

export class ContactEnrichmentWorker {
  constructor({ store, logger, tokenKey, fetchImpl, clock = () => new Date() }) {
    this.store = store;
    this.logger = logger;
    this.options = { tokenKey, fetchImpl };
    this.clock = clock;
  }

  start() {
    if (this.controller) return;
    this.controller = new AbortController();
    this.completion = this.loop(this.controller.signal);
  }

  async stop() {
    this.controller?.abort();
    await this.completion;
    this.controller = null;
  }

  async once() {
    const now = this.clock();
    if (!this.nextCleanup || +now >= this.nextCleanup) {
      await expirePoolSessions(now);
      this.nextCleanup = +now + 60_000;
    }
    if (!await poolAvailable(this.options.tokenKey, now)) return false;
    const claim = await claimListing(this.store, now);
    if (!claim) return false;
    const lease = { _id: claim._id, contactLeaseId: claim.contactLeaseId, contactPhone: null };
    let retryIn = 60 * 60_000;
    try {
      const result = await lookupContactWithPool(claim.token, { ...this.options, now: this.clock() });
      if (result.error === "POOL_EXHAUSTED") {
        retryIn = 0;
        return false;
      }
      if (!result.phone) {
        retryIn = 24 * 60 * 60_000;
        return true;
      }
      await this.store.listingModel.updateOne(lease, {
        $set: { contactPhone: result.phone, contactFetchedAt: this.clock() },
        $unset: { contactLeaseId: 1, contactRetryAt: 1 },
      }, { maxTimeMS });
      retryIn = null;
      this.logger.info("contact.enriched", "Stored a contact for a scored listing");
      return true;
    } finally {
      if (retryIn !== null) {
        await this.store.listingModel.updateOne(lease, {
          $set: { contactRetryAt: new Date(+this.clock() + retryIn) }, $unset: { contactLeaseId: 1 },
        }, { maxTimeMS });
      }
    }
  }

  async loop(signal) {
    this.logger.info("contact.worker.started", "Daily SIM contact worker running");
    while (!signal.aborted) {
      let wait = 30_000;
      try {
        if (await this.once()) wait = 20_000;
      } catch (error) {
        const reason = ["DIVAR_POOL_NOT_CONFIGURED", "DIVAR_CAPTCHA_REQUIRED", "DIVAR_ACCESS_BLOCKED",
          "DIVAR_TOKEN_INVALID"].includes(error.message) ? error.message : "lookup-failed";
        this.logger.warn("contact.enrich.failed", "Contact enrichment paused", { reason });
        wait = 60_000;
      }
      await delay(wait, null, { signal }).catch(() => undefined);
    }
  }
}
