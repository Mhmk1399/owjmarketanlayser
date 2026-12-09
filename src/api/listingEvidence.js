const DAY = 86_400_000;
const validDate = (value, now) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.getTime() <= now.getTime() + 5 * 60_000 ? date : null;
};

export function listingEvidenceRunId(listing) {
  const lifecycle = listing?.lifecycle || {};
  const absence = ["not-seen", "possibly-removed"].includes(lifecycle.status) ||
    (lifecycle.status === "removed" && lifecycle.removalReason === "repeated-absence");
  return (absence && lifecycle.lastReconciledCycleId) || lifecycle.lastConfirmedRunId || null;
}

/** Read-only evidence: discovery is never treated as a fresh detail check. */
export function describeListingEvidence(listing = {}, score, run = null, now = new Date()) {
  const lifecycle = listing.lifecycle || {};
  const checked = validDate(lifecycle.detailFetchedAt, now);
  const seen = validDate(listing.lastSeenAt, now);
  const changed = validDate(lifecycle.lastContentChangedAt, now);
  const firstSeen = validDate(listing.firstSeenAt, now);
  // Old records used first observation as a change timestamp; that is not
  // evidence that the source changed at that time.
  const observedChange = changed && firstSeen && changed.getTime() <= firstSeen.getTime() ? null : changed;
  const generated = validDate(score?.generatedAt, now);
  let availability = "unknown";
  if (lifecycle.status === "removed") {
    availability = lifecycle.removalReason === "policy" ? "excluded" : lifecycle.removalReason === "repeated-absence" ? "possibly-removed" : "unknown";
  } else if (["not-seen", "possibly-removed"].includes(lifecycle.status)) availability = "needs-review";
  else if (lifecycle.status === "active") availability = checked && now - checked <= 14 * DAY ? "active" : "needs-review";

  const completeness = run?.snapshot?.completeness?.status;
  const runStatus = ["complete", "partial", "failed", "stopped", "running"].includes(completeness)
    ? completeness : ["starting", "discovering", "processing"].includes(run?.status) ? "running"
      : ["failed", "stopped"].includes(run?.status) ? run.status : "unknown";
  const number = Number.isFinite(score?.recommendation) ? score.recommendation : null;
  const confidence = Number.isFinite(score?.confidence) && score.confidence >= 0 && score.confidence <= 100 ? score.confidence : null;
  const unavailable = score === undefined;
  const notScored = score === null && listing.quality?.outcome !== "history-only";
  const insufficient = listing.quality?.outcome === "history-only" || (!unavailable && !notScored && (number === null || confidence === null));
  const stale = !generated || !checked || now - generated > 30 * DAY || now - checked > 14 * DAY || (observedChange && generated && observedChange > generated);
  return {
    availability,
    lastSeenAt: seen?.toISOString() || null,
    lastDetailCheckAt: checked?.toISOString() || null,
    lastObservedChangeAt: observedChange?.toISOString() || null,
    run: { id: listingEvidenceRunId(listing), completeness: runStatus, failedDetails: Number.isFinite(run?.snapshot?.completeness?.failedDetails) ? run.snapshot.completeness.failedDetails : null },
    score: { status: insufficient ? "insufficient-data" : unavailable ? "unavailable" : notScored ? "not-scored" : stale ? "stale" : "available", recommendation: insufficient || unavailable || notScored ? null : number, confidence: insufficient || unavailable || notScored ? null : confidence, generatedAt: generated?.toISOString() || null,
      explanations: Array.isArray(score?.snapshot?.explanations) ? score.snapshot.explanations.filter((item) => typeof item === "string").slice(0, 2).map((item) => item.slice(0, 240)) : [] },
  };
}
