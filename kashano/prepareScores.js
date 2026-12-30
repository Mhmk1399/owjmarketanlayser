import { userInfo } from "node:os";
import { classifyListingQuality } from "../src/collector/listingPolicy.js";
import { listingExtraction, _publicListingHelpers } from "../src/collector/publicListing.js";
import { resolveListingLocation } from "../src/locations/hierarchy.js";
import { FeedError, leadId } from "../src/kashano/identity.js";
import { kashanoMapPoint } from "../src/kashano/mapPoint.js";
import { detailCoverage } from "./coverage.js";
import { defaultAreas, feedKey, inFeed } from "./feed.js";

const eligible = { feedKey, saved: true, dormant: { $ne: true }, failure: null, scoringPreparedAt: null };
const conflict = new Error("changed-during-preparation");

export function scoreOptions(args) {
  const options = { limit: 100, dryRun: false };
  for (const arg of args) {
    if (arg === "--dry-run") options.dryRun = true;
    else if (/^--limit=[1-9]\d{0,3}$/.test(arg) && Number(arg.slice(8)) <= 1000) options.limit = Number(arg.slice(8));
    else throw new FeedError("use-prepare-scores-with-limit-1-to-1000-or-dry-run");
  }
  return options;
}

function matchedDetail(job, record) {
  const detail = record?.detail;
  if (!detail || +record.detailAt !== +job.privateCapturedAt || record.source?.provider !== "kashano" ||
      record.source.externalId !== job._id) return false;
  try {
    return leadId(detail) === job._id && inFeed(detail, defaultAreas, job.facts);
  } catch (error) {
    if (error instanceof FeedError) return false;
    throw error;
  }
}

// Build the fingerprint from the existing normalized row, never from the
// encrypted response. No price, description, media or lifecycle rewrite.
function scorePatch(row, detail, areaId) {
  const next = { ...row };
  const point = kashanoMapPoint(detail.address) || kashanoMapPoint(row.coordinates);
  const patch = {};
  if (point) {
    next.coordinates = { ...row.coordinates, ...point };
    patch.coordinates = next.coordinates;
  }
  if (!row.neighborhood) patch.neighborhood = next.neighborhood = defaultAreas.get(areaId);
  if (!row.city) patch.city = next.city = "تهران";
  if (!row.resolvedLocation || row.resolvedLocation.matchConfidence === "unmatched" || !row.neighborhood || !row.city) {
    patch.resolvedLocation = next.resolvedLocation = resolveListingLocation(next);
  }
  const { outcome, reasons } = classifyListingQuality(next);
  patch.quality = next.quality = { ...row.quality, outcome, outcomeReasons: reasons };
  patch.extraction = listingExtraction(next, row.extraction?.source ?? "kashano-detail");
  patch.contentFingerprint = _publicListingHelpers.fingerprintFor(next);
  return patch;
}

export async function prepareScores(db, { limit = 100, dryRun = false, signal } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) throw new RangeError("Invalid preparation limit");
  const jobs = await db.jobs.find(eligible, {
    projection: { privateCapturedAt: 1, fetchedAt: 1, revision: 1, facts: 1 }, maxTimeMS: 15000,
  }).sort({ _id: 1 }).limit(limit).toArray();
  const listings = db.connection.db.collection("kashano_listings");
  const actor = userInfo().username;
  const report = { dryRun, checked: 0, prepared: 0, scoringReady: 0, unavailable: 0, skipped: 0, conflicts: 0 };
  for (const job of jobs) {
    if (signal?.aborted) break;
    report.checked++;
    const guard = { ...eligible, _id: job._id, privateCapturedAt: job.privateCapturedAt ?? null,
      revision: job.revision ?? null, fetchedAt: job.fetchedAt ?? null };
    const record = job.privateCapturedAt && await db.records.read(job._id, actor, { allowMissing: true });
    const matched = matchedDetail(job, record);
    const identity = { token: "kashano_" + job._id, "source.provider": "kashano",
      "source.externalId": job._id, "lifecycle.status": "active" };
    const row = matched && await listings.findOne(identity, { maxTimeMS: 3000 });
    const now = new Date();
    if (!row?.contentFingerprint || (row.lifecycle?.detailFetchedAt &&
        +new Date(row.lifecycle.detailFetchedAt) !== +job.privateCapturedAt)) {
      // Retention may have deleted the encrypted detail. Do not retry an
      // unavailable archive repeatedly. The live worker handles a fresh capture.
      if (!dryRun && !(await db.jobs.updateOne(guard, { $set: { scoringPreparedAt: now } })).matchedCount) {
        report.conflicts++;
      } else if (!record?.detail) report.unavailable++;
      else report.skipped++;
      continue;
    }
    const { detail } = record;
    const areaId = Number(detail.address?.areaID ?? detail.address?.area?.areaID ?? detail.areaID ?? job.facts.kashanoAreaId);
    const patch = scorePatch(row, detail, areaId);
    if (!dryRun) {
      try {
        await db.connection.transaction(async session => {
          const result = await db.jobs.updateOne(guard, { $set: {
            scoringPreparedAt: now, "facts.kashanoAreaId": areaId, coverage: detailCoverage(detail),
          } }, { session });
          if (!result.matchedCount) throw conflict;
          const saved = await listings.updateOne({ ...identity, _id: row._id, contentFingerprint: row.contentFingerprint,
            "lifecycle.detailFetchedAt": row.lifecycle?.detailFetchedAt ?? null }, { $set: patch }, { session });
          if (!saved.matchedCount) throw conflict;
          const feed = await db.state.updateOne({ _id: "feed" }, { $max: { lastScoringChangeAt: now } }, { session });
          if (!feed.matchedCount) throw new FeedError("missing-kashano-state");
        });
      } catch (error) {
        if (error !== conflict) throw error;
        report.conflicts++;
        continue;
      }
    }
    report.prepared++;
    if (patch.quality.outcome === "scoring-ready") report.scoringReady++;
  }
  return report;
}
