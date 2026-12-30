import { feedKey } from "../kashano/filters.js";

const limits = { maxTimeMS: 2_000, timeoutMS: 2_000 };
const workerStates = new Set(["running", "complete", "partial", "blocked", "failed", "stopped"]);
const timestamp = value => value instanceof Date && value.getTime() > 0 ? value.toISOString() : null;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;

// The worker probe only needs this indexed document. A subscription check can
// fail before the feed key is initialized. Never project IDs or diagnostics.
export async function kashanoCheckpoint(db, now = new Date()) {
  const feed = await db.collection("kashano_state").findOne({ _id: "feed", feedKey: { $in: [feedKey, null] } }, {
    ...limits,
    projection: {
      _id: 0, status: 1, heartbeat: 1, leaseUntil: 1, lastPollAt: 1,
      lastWriteAt: 1, lastSweepAt: 1, nextPoll: 1, activeDays: 1,
      failures: 1, failed: 1, rejected: 1, captured: 1,
    },
  });
  const status = workerStates.has(feed?.status) ? feed.status : "unknown";
  const expired = status === "running" && !(feed.leaseUntil instanceof Date && feed.leaseUntil > now);
  const lastPollAt = timestamp(feed?.lastPollAt);
  return {
    status: expired ? "stalled" : status,
    heartbeatAt: timestamp(feed?.heartbeat),
    lastPollAt,
    lastPollAgeSeconds: lastPollAt ? Math.max(0, Math.floor((now - feed.lastPollAt) / 1000)) : null,
    lastWriteAt: timestamp(feed?.lastWriteAt),
    lastSweepAt: timestamp(feed?.lastSweepAt),
    nextPollAt: status === "running" ? null : timestamp(feed?.nextPoll),
    activeDays: Number.isFinite(feed?.activeDays) && feed.activeDays >= 0 ? feed.activeDays : null,
    consecutiveFailures: count(feed?.failures),
    failedDetails: count(feed?.failed),
    rejected: count(feed?.rejected),
    captured: count(feed?.captured),
  };
}

async function readStatus(db, now) {
  const queue = { feedKey, pending: true };
  const jobs = db.collection("kashano_jobs");
  return Promise.all([
    kashanoCheckpoint(db, now),
    // Both queries use the worker index on feedKey, pending, due and _id.
    jobs.countDocuments(queue, limits),
    jobs.findOne({ ...queue, due: { $lte: now } }, {
      ...limits, sort: { due: 1, _id: 1 }, projection: { _id: 0, due: 1 },
    }),
  ]);
}

export async function kashanoStatus(db) {
  const now = new Date();
  const [checkpoint, pending, oldest] = await readStatus(db, now).catch(() => {
    throw Object.assign(new Error("kashano-status-unavailable"), { status: 503 });
  });
  const oldestDueAt = timestamp(oldest?.due);
  return {
    ...checkpoint,
    pending: count(pending),
    oldestDueAt,
    oldestDueAgeSeconds: oldestDueAt ? Math.floor((now - oldest.due) / 1000) : null,
  };
}
