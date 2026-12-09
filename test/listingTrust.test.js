import test from "node:test";
import assert from "node:assert/strict";
import { describeListingEvidence } from "../src/api/listingEvidence.js";
import { scoreExplanation } from "../dashboard/src/scoreExplanation.js";

const now = new Date("2026-12-08T12:00:00Z");
const current = { lifecycle: { status: "active", detailFetchedAt: "2026-12-07T12:00:00Z", lastContentChangedAt: "2026-12-06T12:00:00Z", lastConfirmedRunId: "run-1" }, lastSeenAt: "2026-12-08T11:00:00Z", quality: { outcome: "scoring-ready" } };

test("distinguishes detail checks, discovery, observed changes, run completeness and score evidence", () => {
  const result = describeListingEvidence(current, { recommendation: 80, confidence: 68, generatedAt: "2026-12-07T13:00:00Z" }, { status: "completed", snapshot: { completeness: { status: "partial", failedDetails: 2 } } }, now);
  assert.equal(result.lastDetailCheckAt, new Date(current.lifecycle.detailFetchedAt).toISOString());
  assert.equal(result.lastSeenAt, new Date(current.lastSeenAt).toISOString());
  assert.equal(result.lastObservedChangeAt, new Date(current.lifecycle.lastContentChangedAt).toISOString());
  assert.equal(result.run.completeness, "partial");
  assert.equal(result.score.status, "available");
  assert.equal(result.score.confidence, 68);
});

test("recent discovery does not make old details or old scores fresh", () => {
  const listing = { ...current, lifecycle: { ...current.lifecycle, detailFetchedAt: "2026-10-01T00:00:00Z", lastContentChangedAt: "2026-12-07T16:00:00Z" } };
  const result = describeListingEvidence(listing, { recommendation: 80, confidence: 30, generatedAt: "2026-12-07T13:00:00Z" }, null, now);
  assert.equal(result.availability, "needs-review");
  assert.equal(result.score.status, "stale");
  assert.equal(result.run.completeness, "unknown");
  assert.equal(describeListingEvidence(current, null, { status: "failed" }, now).run.completeness, "failed");
  assert.equal(describeListingEvidence(current, null, { status: "completed" }, now).run.completeness, "unknown");
});

test("unknown, policy-excluded and repeatedly missing listings do not become confirmed source deletions", () => {
  assert.equal(describeListingEvidence({ lifecycle: { status: "removed" } }, null, null, now).availability, "unknown");
  assert.equal(describeListingEvidence({ lifecycle: { status: "removed", removalReason: "policy" } }, null, null, now).availability, "excluded");
  assert.equal(describeListingEvidence({ lifecycle: { status: "removed", removalReason: "repeated-absence" } }, null, null, now).availability, "possibly-removed");
  assert.equal(describeListingEvidence({ lifecycle: { status: "not-seen", lastConfirmedRunId: "seen-old", lastReconciledCycleId: "reconciled-new" } }, null, null, now).run.id, "reconciled-new");
});

test("missing score, score evidence and history-only files cannot appear as an available score", () => {
  assert.equal(describeListingEvidence(current, null, null, now).score.status, "not-scored");
  assert.equal(describeListingEvidence(current, undefined, null, now).score.status, "unavailable");
  assert.equal(describeListingEvidence({ ...current, quality: { outcome: "history-only" } }, { recommendation: 90, confidence: 90, generatedAt: now }, null, now).score.status, "insufficient-data");
  assert.equal(describeListingEvidence(current, { recommendation: null, confidence: 80, generatedAt: now }, null, now).score.status, "insufficient-data");
});

test("score explanations are localized and limited to short evidence items", () => {
  const reason = "Nearby comparable evidence is limited.";
  const result = describeListingEvidence(current, { recommendation: 80, confidence: 68, generatedAt: now, snapshot: { explanations: [reason, "second", "third"] } }, null, now);
  assert.equal(result.score.explanations.length, 2);
  assert.equal(scoreExplanation(result.score.explanations[0]), "تعداد یا کیفیت فایل‌های مشابه نزدیک محدود است.");
});
