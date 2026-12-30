import { activeScoreFilter } from "../scoring/activeScore.js";
import { scoringEligibilityReasons } from "../scoring/cleanListings.js";
import { feedKey } from "../kashano/filters.js";
import { kashanoStatus } from "./kashanoStatus.js";

const pageSize = 25;
const limit = { maxTimeMS: 10000 };
const code = value => typeof value === "string" && /^[a-z][a-z0-9-]{0,62}$/.test(value) ? value : null;
const failures = (value, fallback) => value ? code(value) || fallback : null;
const sumIf = test => ({ $sum: { $cond: [test, 1, 0] } });
const number = value => Number.isFinite(value) ? value : 0;
const date = value => value instanceof Date && Number.isFinite(+value) ? value.toISOString() : null;

function breakdown(counts, http = false) {
  return Object.entries(counts || {}).flatMap(([key, count]) => {
    const reason = http ? (/^[45]\d{2}$/.test(key) ? "http-" + key : null) : code(key);
    return reason && Number.isSafeInteger(count) && count > 0 ? [{ reason, count }] : [];
  }).slice(0, 15);
}

function filters(params) {
  const provider = params.get("provider") || "all";
  const status = params.get("status") || "all";
  const page = Number(params.get("page") || 1);
  const text = (params.get("q") || "").trim();
  if (!["all", "divar", "kashano"].includes(provider) ||
      !["all", "unscored", "no-phone", "both", "eligible", "issues", "scored", "failed"].includes(status) ||
      !Number.isSafeInteger(page) || page < 1 || page > 100000 || text.length > 80) {
    throw Object.assign(new Error("invalid-query"), { status: 400 });
  }
  const match = {
    all: {}, unscored: { scored: false }, "no-phone": { phone: false },
    both: { scored: false, phone: false }, eligible: { eligible: true },
    issues: { eligible: false }, scored: { scored: true }, failed: { failed: true },
  }[status];
  if (provider !== "all") match.provider = provider;
  if (text) {
    const pattern = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [{ title: pattern }, { neighborhood: pattern }, { token: pattern }];
  }
  return { match, page };
}

// Only booleans leave the phone projections. This view deliberately starts
// before catalog eligibility, including jobs whose detail was never saved.
const projection = {
  token: 1, title: 1, neighborhood: 1, lastSeenAt: 1, subcategory: 1,
  "quality.outcome": 1, "quality.outcomeReasons": 1, "property.area": 1,
  "pricing.price": 1, "coordinates.latitude": 1, "coordinates.longitude": 1, "lifecycle.status": 1,
};
function inventory(modelId, match, page, excluded) {
  const linked = [
    { $lookup: { from: "kashano_jobs", localField: "source.externalId", foreignField: "_id",
      pipeline: [{ $project: { feedKey: 1, saved: 1, "coverage.contactNumber": 1, failure: 1, dormant: 1, pending: 1 } }], as: "job" } },
    { $unwind: { path: "$job", preserveNullAndEmptyArrays: true } },
    { $project: { ...projection, provider: { $literal: "kashano" },
      phone: { $eq: ["$job.coverage.contactNumber", true] }, failure: "$job.failure", pending: "$job.pending",
      available: { $and: [{ $eq: ["$job.feedKey", feedKey] }, { $eq: ["$job.saved", true] },
        { $ne: ["$job.dormant", true] }, { $not: ["$job.failure"] }] } } },
  ];
  return [
    { $match: { "source.provider": { $in: [null, "divar"] } } },
    { $project: { ...projection, provider: { $literal: "divar" }, available: { $literal: true },
      phone: { $regexMatch: { input: { $cond: [{ $eq: [{ $type: "$contactPhone" }, "string"] }, "$contactPhone", ""] }, regex: /^09[0-9]{9}$/ } } } },
    { $unionWith: { coll: "kashano_listings", pipeline: linked } },
    { $unionWith: { coll: "kashano_jobs", pipeline: [
      { $match: { feedKey, saved: { $ne: true } } },
      { $project: { _id: 0, token: { $concat: ["kashano_", "$_id"] }, provider: { $literal: "kashano" },
        available: { $literal: false }, phone: { $eq: ["$coverage.contactNumber", true] }, pending: 1, failure: 1,
        neighborhood: "$facts.neighborhood", "property.area": "$facts.area", "pricing.price": "$facts.price",
        lastSeenAt: "$seenAt", queued: { $literal: true } } },
    ] } },
    ...(modelId ? [{ $lookup: {
      from: "listingscores", localField: "token", foreignField: "token", as: "score",
      pipeline: [{ $match: activeScoreFilter(modelId) }, { $limit: 1 },
        { $project: { _id: 0, recommendation: 1, confidence: 1, risk: 1 } }],
    } }, { $set: { score: { $first: "$score" } } }] : []),
    { $set: {
      scored: { $isNumber: "$score.recommendation" },
      failed: { $or: [{ $toBool: { $ifNull: ["$failure", false] } }, { $eq: ["$quality.outcome", "history-only"] }] },
    } },
    { $set: { eligible: { $and: ["$scored", "$available", "$phone", { $ne: ["$quality.outcome", "history-only"] },
      { $not: [{ $in: ["$token", { $literal: excluded }] }] }] } } },
    { $facet: {
      providers: [{ $group: { _id: "$provider", total: { $sum: 1 }, scored: sumIf("$scored"), withPhone: sumIf("$phone"),
        eligible: sumIf("$eligible"), failed: sumIf("$failed"), average: { $avg: "$score.recommendation" },
        confidence: { $avg: "$score.confidence" }, risk: { $avg: "$score.risk" } } }],
      total: [{ $match: match }, { $count: "count" }],
      rows: [{ $match: match }, { $sort: { lastSeenAt: -1, token: 1 } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }],
    } },
  ];
}

function present(row) {
  const reasons = new Set((row.quality?.outcomeReasons || []).map(code).filter(Boolean));
  if (row.failure) reasons.add(failures(row.failure, "detail-failed"));
  if (row.pending) reasons.add("pending-detail");
  if (!row.scored && !row.queued) {
    if (reasons.size === 0) for (const reason of scoringEligibilityReasons(row)) reasons.add(reason);
    if (!reasons.size) reasons.add("awaiting-score");
  }
  if (!row.phone) reasons.add("no-phone");
  if (!row.eligible && !reasons.size) reasons.add("outside-feed");
  return {
    token: row.token, provider: row.provider, title: String(row.title || "").slice(0, 130),
    neighborhood: String(row.neighborhood || "").slice(0, 64), at: date(row.lastSeenAt),
    price: number(row.pricing?.price), area: number(row.property?.area), phone: row.phone === true,
    eligible: row.eligible, score: row.score ?? null, reasons: [...reasons], canOpen: row.available === true,
  };
}

async function activity(db) {
  const recent = (name, projection) => db.collection(name).find({}, { projection, ...limit })
    .sort({ startedAt: -1 }).limit(6).toArray();
  const [divar, kashano, runs, worker, feed, current] = await Promise.all([
    recent("crawlruns", { status: 1, startedAt: 1, endedAt: 1, "snapshot.failed": 1, "snapshot.error": 1,
      "snapshot.discovered": 1, "snapshot.successful": 1, "snapshot.filtered": 1, "snapshot.httpWarnings": 1 }),
    recent("kashano_runs", { status: 1, startedAt: 1, endedAt: 1, reason: 1, errors: 1, captured: 1, discovered: 1, failed: 1 }),
    recent("trainingruns", { status: 1, startedAt: 1, endedAt: 1, sourceListingCount: 1, acceptedCount: 1,
      rejectedCount: 1, "metrics.cleaning.rejectionCounts": 1 }),
    db.collection("scoring_activity").findOne({ _id: "latest" }, limit), kashanoStatus(db),
    db.collection("servicestates").findOne({ key: "crawler" }, { ...limit, projection: { updatedAt: 1,
      "crawl.status": 1, "crawl.processed": 1, "crawl.successful": 1, "crawl.failed": 1, "crawl.error": 1 } }),
  ]);
  const crawl = current?.crawl;
  // Never send upstream diagnostics, raw error messages or private run snapshots.
  const log = (row, source, input, saved, failed, reason) => ({
    source, at: date(row.startedAt), endedAt: date(row.endedAt), status: code(row.status),
    input: number(input), saved: number(saved), failed: number(failed), error: failures(reason, "request-failed"),
    reasons: source === "divar" ? breakdown(row.snapshot?.httpWarnings, true)
      : breakdown(source === "scorer" ? row.metrics?.cleaning?.rejectionCounts : row.errors),
    ...(source === "divar" && { filtered: number(row.snapshot?.filtered) }),
  });
  const logs = [
    ...divar.map(r => log(r, "divar", r.snapshot?.discovered, r.snapshot?.successful, r.snapshot?.failed, r.snapshot?.error)),
    ...kashano.map(r => log(r, "kashano", r.discovered, r.captured, r.failed, r.reason || Object.keys(r.errors || {})[0])),
    ...runs.map(r => log(r, "scorer", r.sourceListingCount, r.acceptedCount, r.rejectedCount, r.status === "failed" ? "training-failed" : null)),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { logs, live: {
    divar: { status: code(crawl?.status), at: date(current?.updatedAt), processed: number(crawl?.processed),
      failed: number(crawl?.failed), error: failures(crawl?.error, "request-failed") },
    kashano: { status: feed.status, at: feed.heartbeatAt || feed.lastPollAt, pending: feed.pending, failed: feed.failedDetails },
    scorer: { status: code(worker?.status) || code(runs[0]?.status), at: date(worker?.updatedAt || runs[0]?.endedAt),
      trigger: code(worker?.trigger) },
  } };
}

export async function marketQuality(db, params, excluded = []) {
  const { match, page } = filters(params);
  const model = await db.collection("modelversions").findOne({ kind: "batch-price", status: "active" },
    { projection: { modelId: 1, generatedAt: 1, version: 1 }, ...limit });
  const [result, progress] = await Promise.all([
    db.collection("listings").aggregate(inventory(model?.modelId, match, page, excluded), { ...limit, allowDiskUse: true }).next(),
    activity(db),
  ]);
  return { at: new Date().toISOString(), model: model ? { generatedAt: date(model.generatedAt), version: model.version } : null,
    ...progress, providers: result.providers.map(({ _id, ...stats }) => ({ provider: _id, ...stats })),
    total: result.total[0]?.count || 0, page, pageSize, rows: result.rows.map(present) };
}
