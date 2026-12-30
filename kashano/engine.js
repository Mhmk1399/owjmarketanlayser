import { randomUUID, createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { createClient, diagnostics, FeedError } from "./client.js";
import { leadId, resolveAreas, service } from "./services/kashanoService.js";
import { feedKey, inFeed } from "./feed.js";
import { facts, mapDetail } from "./mapper.js";
import { detailCoverage } from "./coverage.js";

const leaseMs = 120000;
const staleMs = 7 * 86400000;
const later = ms => new Date(Date.now() + ms);
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export class Worker {
  constructor(db, config, { signal, fetchImpl, logger, onProgress = () => {} } = {}) {
    this.db = db;
    this.config = config;
    this.signal = signal;
    this.logger = logger;
    this.onProgress = onProgress;
    this.api = service(createClient(config, {
      signal, fetchImpl,
      reserve: async interval => {
        const wait = this.nextRequest - Date.now();
        if (wait > 0) await sleep(wait, undefined, { signal });
        this.nextRequest = later(interval);
        await this.checkpoint({ nextRequest: this.nextRequest });
      },
    }));
  }

  // Every commit writes the same lease document. A takeover conflicts with a
  // stale transaction, including one that waited on a slow provider response.
  async checkpoint(fields, session) {
    const now = new Date();
    const result = await this.db.state.updateOne({
      _id: "feed", owner: this.owner, leaseUntil: { $gt: now },
    }, { $set: { heartbeat: now, leaseUntil: later(leaseMs), ...fields } }, { session });
    if (!result.matchedCount) throw new Error("lease-lost");
    this.onProgress();
  }

  recordFailure(reason) {
    const counts = this.stats.errors;
    counts[reason] = (counts[reason] ?? 0) + 1;
  }

  // Bring pre-archive jobs forward once. Keep ordinary pending work and its
  // retry dates intact. The usual detail budget still limits provider calls.
  async scheduleBackfill(feed) {
    if (!this.db.records || feed.privateBackfillDone) return;
    const { jobs, connection } = this.db;
    const filter = { feedKey, ...(feed.privateCursor && { _id: { $gt: feed.privateCursor } }) };
    const rows = await jobs.find(filter, { projection: { _id: 1 } }).sort({ _id: 1 }).limit(200).toArray();
    await connection.transaction(async session => {
      await jobs.updateMany({
        feedKey, _id: { $in: rows.map(row => row._id) }, privateCapturedAt: null,
        pending: false, dormant: { $ne: true },
        $or: [{ saved: true }, { failure: "unsupported-category" }],
      }, [{ $set: { due: { $ifNull: ["$fetchedAt", new Date(0)] } } }], { session });
      await this.checkpoint({ privateCursor: rows.at(-1)?._id ?? null,
        privateBackfillDone: rows.length < 200 }, session);
    });
  }

  async discover(offset, head) {
    const { batchSize, currency } = this.config;
    const rows = await this.api.fetchLeadsList(offset, batchSize);
    const now = new Date();
    const unique = new Map();
    const summaries = new Map();
    let rejected = 0;
    for (const raw of rows) {
      try {
        const id = leadId(raw);
        if (!inFeed(raw, this.areas)) throw new FeedError("outside-feed");
        if (this.db.records) summaries.set(id, raw);
        let summary;
        try {
          summary = facts(raw, currency, now, this.areas);
        } catch (error) {
          if (!this.db.records || !(error instanceof FeedError)) throw error;
          // A malformed list price should not prevent a valid detail fetch.
          this.recordFailure(error.message);
          summary = facts({ eType: raw.eType, address: raw.address, areaID: raw.areaID,
            dealType: raw.lead?.dType ?? raw.dealType }, currency, now, this.areas);
        }
        const revision = digest([summary, raw.lead?.sortTime]);
        unique.set(id, { summary, revision });
      } catch (error) {
        if (!(error instanceof FeedError)) throw error;
        this.recordFailure(error.message);
        rejected++;
      }
    }
    if (rows.length && !unique.size) throw new FeedError("unusable-page");
    const pageKey = digest([...unique.keys()]);
    const end = rows.length < batchSize;
    const following = end ? 0 : offset + Math.ceil(batchSize * 0.8);
    const resume = head && this.offset > 0 && !end;
    const next = resume ? this.offset : following;
    if (!head && !end && this.pageKey === pageKey) throw new FeedError("repeated-page");
    await this.db.connection.transaction(async session => {
      const known = await this.db.jobs.find({ _id: { $in: [...unique.keys()] } }, { session }).toArray();
      const indexed = new Map(known.map(row => [row._id, row]));
      const ops = [];
      const confirmed = [];
      for (const [id, { summary, revision }] of unique) {
        const old = indexed.get(id)?.feedKey === feedKey ? indexed.get(id) : null;
        const changed = old?.revision !== revision;
        const fields = { feedKey, revision, seenAt: now, facts: { ...old?.facts, ...summary } };
        if (!old) Object.assign(fields, { saved: false, privateCapturedAt: null, fetchedAt: null, coverage: null });
        if (old?.saved) confirmed.push("kashano_" + id);
        // Repeated discovery must not reset a retry delay or starve old work.
        if (!old || old.dormant || (changed && !old.pending)) {
          Object.assign(fields, { due: now, attempts: 0, pending: true, failure: null, dormant: false });
        }
        ops.push({ updateOne: { filter: { _id: id }, update: { $set: fields }, upsert: true } });
      }
      if (ops.length) await this.db.jobs.bulkWrite(ops, { session });
      await this.db.records?.saveSummaries(summaries, now, this.owner, session);
      if (confirmed.length) {
        await this.db.store.listingModel.updateMany({ token: { $in: confirmed }, "source.provider": "kashano" },
          { $set: { lastSeenAt: now, "lifecycle.lastDiscoveredAt": now, "lifecycle.status": "active",
            "lifecycle.lastConfirmedRunId": this.owner } }, { session });
      }
      await this.checkpoint({
        offset: next, lastPageAt: now,
        ...(head ? { lastPollAt: now, headFingerprint: pageKey } : {}),
        ...(!resume ? { pageKey } : {}),
        ...(end ? { lastSweepAt: now } : {}),
      }, session);
    });
    this.offset = next;
    if (!resume) this.pageKey = pageKey;
    this.stats.pages++;
    this.stats.discovered += unique.size;
    this.stats.rejected += rejected;
    return !end;
  }

  async hydrate(job) {
    const { jobs, connection, store, records } = this.db;
    const token = "kashano_" + job._id;
    const stale = Date.now() - job.seenAt.getTime() >= staleMs;
    try {
      const detail = stale ? null : await this.api.fetchLeadDetail(job._id);
      if (!stale && leadId(detail) !== job._id) throw new FeedError("id-mismatch");
      if (!stale && !inFeed(detail, this.areas, job.facts)) throw new FeedError("outside-feed");
      const now = new Date();
      const outcome = await connection.transaction(async session => {
        if (stale) {
          // A rolling feed gives no reliable removal evidence.
          await store.listingModel.updateOne({ token }, { $set: { "lifecycle.status": "not-seen" } }, { session });
          await jobs.updateOne({ _id: job._id }, { $set: { pending: false, due: null, dormant: true } }, { session });
          await this.checkpoint({}, session);
          return { stale: true };
        }
        await records?.saveDetail(job._id, detail, now, this.owner, session);
        const previous = await store.listingModel.findOne({ token }, { _id: 0 }).session(session).lean();
        const existing = previous && JSON.parse(JSON.stringify(previous));
        let listing;
        let failure = null;
        try {
          listing = mapDetail(job, detail, existing, this.config, now, this.areas);
        } catch (error) {
          // A valid source record may not fit the public residential schema.
          // Keep the original and retry mapping on revision or normal refresh.
          if (!records || !(error instanceof FeedError)) throw error;
          failure = error.message;
        }
        const result = listing && await store.upsertListing(listing, this.owner, { existing, session });
        await jobs.updateOne({ _id: job._id }, { $set: {
          coverage: detailCoverage(detail), ...(records && { privateCapturedAt: now, scoringPreparedAt: now }),
          ...(listing && { saved: true }), pending: false, attempts: 0, failure, fetchedAt: now,
          due: new Date(Math.min(+now + this.config.refreshMs, +job.seenAt + staleMs)),
        } }, { session });
        await this.checkpoint({ lastWriteAt: now, ...(result?.changed && { lastScoringChangeAt: now }) }, session);
        return { changed: result?.changed, failure };
      });
      if (outcome.stale) this.stats.stale++;
      else if (outcome.failure) {
        this.recordFailure(outcome.failure);
        this.stats.privateOnly++;
      } else if (outcome.changed) this.stats.changed++;
      else this.stats.unchanged++;
      if (!stale && records) this.stats.captured++;
    } catch (error) {
      // Account, quota, network and database failures are feed-wide. Never
      // spend an individual listing's retry budget on them.
      if (!(error instanceof FeedError) || error.waitMs ||
          ["network-error", "upstream-unavailable"].includes(error.message)) throw error;
      const attempts = job.attempts + 1;
      const pending = error.message !== "outside-feed" && attempts < this.config.attempts;
      await connection.transaction(async session => {
        await jobs.updateOne({ _id: job._id }, { $set: {
          attempts, pending, failure: error.message,
          due: pending ? later(Math.min(3600000, 30000 * 2 ** attempts)) : null,
        } }, { session });
        await this.checkpoint({}, session);
      });
      this.recordFailure(error.message);
      this.stats.failed++;
    }
  }

  async collect(targetId) {
    const { jobs } = this.db;
    const { config } = this;
    if (config.pendingOnly) {
      const queued = await jobs.find({ feedKey, pending: true, dormant: { $ne: true },
        due: { $lte: new Date() } }).sort({ due: 1, _id: 1 }).limit(config.details).toArray();
      for (const job of queued) {
        this.signal?.throwIfAborted();
        await this.hydrate(job);
      }
      return null;
    }
    if (targetId) {
      // Only refresh an active lead already discovered by this feed.
      const job = await jobs.findOne({ feedKey, _id: targetId, dormant: { $ne: true },
        seenAt: { $gt: new Date(Date.now() - staleMs) } });
      if (!job) throw new FeedError("active-lead-not-found");
      if (job.failure && job.attempts && (!job.due || job.due > new Date())) {
        throw new FeedError("lead-retry-unavailable");
      }
      await this.hydrate(job);
      return null;
    }
    let reason = null;
    const pending = await jobs.countDocuments({ feedKey, pending: true }, { limit: config.backlog });
    if (pending >= config.backlog) {
      reason = "backpressure";
    } else {
      for (let i = 0; i < config.pages && pending + i * config.batchSize < config.backlog; i++) {
        try {
          if (!await this.discover(i ? this.offset : 0, i === 0)) break;
        } catch (error) {
          if (!(error instanceof FeedError) || error.waitMs || !i) throw error;
          reason = error.message; // Keep the failed offset, drain known work.
          break;
        }
      }
    }
    // Reserve capacity for both the oldest refreshes and newly discovered
    // work. A burst of many old refreshes must not starve first details.
    const cutoff = new Date();
    const page = (pending, limit) => jobs.find({ feedKey, pending, due: { $lte: cutoff } })
      .sort({ due: 1, _id: 1 }).limit(limit).toArray();
    const [newJobs, refreshes] = await Promise.all([page(true, config.details), page(false, config.details)]);
    const due = [];
    while (due.length < config.details && (newJobs.length || refreshes.length)) {
      const refresh = config.details === 1
        ? refreshes[0]?.due < newJobs[0]?.due
        : due.length % 4 === 1;
      const useRefresh = !newJobs.length || (refresh && refreshes.length > 0);
      due.push(useRefresh ? refreshes.shift() : newJobs.shift());
    }
    for (const job of due) {
      this.signal?.throwIfAborted();
      await this.hydrate(job);
    }
    return reason;
  }

  async cycle(targetId = null) {
    const { state, jobs, runs, connection } = this.db;
    const config = this.config;
    const startedAt = new Date();
    const owner = randomUUID();
    const acquired = await state.findOneAndUpdate({
      _id: "feed", leaseUntil: { $lte: startedAt }, nextPoll: { $lte: startedAt },
      currency: { $in: [null, config.currency] },
    }, { $set: { owner, leaseUntil: later(leaseMs), status: "running", startedAt, heartbeat: startedAt, currency: config.currency } },
    { returnDocument: "after", includeResultMetadata: false });
    if (!acquired) {
      const feed = await state.findOne({ _id: "feed" });
      if (feed?.currency && feed.currency !== config.currency) throw new Error("price-unit-conflict");
      return { status: "waiting", feed };
    }
    this.owner = owner;
    this.offset = acquired.offset;
    this.pageKey = acquired.pageKey;
    this.nextRequest = acquired.nextRequest;
    this.stats = { errors: {}, pages: 0, discovered: 0, rejected: 0, changed: 0, unchanged: 0,
      failed: 0, stale: 0, captured: 0, privateOnly: 0 };
    let status = "complete";
    let delay = config.pollMs;
    let reason = null;
    let diagnostic = null;
    let activeDays = null;
    try {
      activeDays = await this.api.checkFilingStatus();
      if (!this.areas || Date.now() >= this.refreshAreasAt) {
        this.areas = await resolveAreas(this.api, this.logger, this.areas);
        this.refreshAreasAt = Date.now() + 86400000;
      }
      if (acquired.feedKey !== feedKey) {
        // Keep the shared lease and provider cooldown. Offsets and old jobs
        // only apply to the exact query that originally produced them.
        const reset = { feedKey, offset: 0, pageKey: null, headFingerprint: null, lastSweepAt: null,
          lastPollAt: null, lastPageAt: null, privateCursor: null, privateBackfillDone: false };
        await this.checkpoint(reset);
        Object.assign(acquired, reset);
        this.offset = 0;
        this.pageKey = null;
      }
      await this.scheduleBackfill(acquired);
      if (activeDays != null && activeDays <= 3) this.logger?.warn("kashano.expiry", "Filing subscription expiring", { activeDays });
      reason = await this.collect(targetId);
      if (reason || this.stats.failed || this.stats.rejected) status = "partial";
    } catch (error) {
      if (this.signal?.aborted) {
        status = "stopped";
        delay = 0;
      } else if (error instanceof FeedError) {
        status = error.waitMs ? "blocked" : "failed";
        diagnostic = diagnostics(error);
        reason = error.message;
        delay = error.waitMs || Math.min(900000, config.pollMs * 2 ** Math.min(6, acquired.failures ?? 0));
      } else {
        throw error; // No progress beyond the last fenced commit. Lease expires.
      }
    }
    const endedAt = new Date();
    const pending = await jobs.countDocuments({ feedKey, pending: true }, { limit: config.backlog + config.batchSize });
    const result = { status, reason, diagnostic, activeDays, startedAt, endedAt, nextPoll: later(delay), pending, ...this.stats };
    await connection.transaction(async session => {
      await runs.insertOne({ _id: owner, ...result }, { session });
      await this.checkpoint({ ...result, owner: null, leaseUntil: new Date(0),
        failures: status === "failed" ? (acquired.failures ?? 0) + 1 : 0,
      }, session);
    });
    return { runId: owner, ...result };
  }
}
