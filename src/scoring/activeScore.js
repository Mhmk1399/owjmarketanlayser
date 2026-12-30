// A more recent crawl can invalidate a listing before the next scoring run.
export const poolQuality = { "quality.outcome": { $ne: "history-only" } };

// The pool and phone queue agree on which active model scores are usable.
export function activeScoreFilter(modelId) {
  return {
    modelId,
    recommendation: { $type: "number", $gte: 0, $lte: 100 },
    confidence: { $type: "number", $gte: 0, $lte: 100 },
  };
}
