/** Aggregate human-labelled, de-identified classifications; never persist source text or identities. */
export function evaluateAdvertiserReview(rows) {
  if (!Array.isArray(rows) || rows.length > 10_000) throw new Error("Expected at most 10000 reviewed rows");
  const classes = new Set(["personal", "real-estate-business", "unknown"]);
  const allowed = new Set(["id", "reviewedType", "predictedType", "shouldInclude", "included"]);
  const seen = new Set();
  const confusion = { truePersonal: 0, falsePersonal: 0, missedPersonal: 0, correctNonPersonal: 0, unreviewable: 0 };
  const policy = { falseIncluded: 0, falseExcluded: 0, correctIncluded: 0, correctExcluded: 0, notReviewed: 0 };
  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row) || Object.keys(row).some((key) => !allowed.has(key)) ||
        typeof row.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(row.id) || seen.has(row.id) ||
        !classes.has(row.reviewedType) || !classes.has(row.predictedType) ||
        (row.shouldInclude !== undefined && typeof row.shouldInclude !== "boolean") ||
        (row.included !== undefined && typeof row.included !== "boolean")) throw new Error("Invalid or duplicate review row; use only the permitted de-identified fields");
    seen.add(row.id);
    if (row.reviewedType === "unknown") confusion.unreviewable++;
    else if (row.reviewedType === "personal") confusion[row.predictedType === "personal" ? "truePersonal" : "missedPersonal"]++;
    else confusion[row.predictedType === "personal" ? "falsePersonal" : "correctNonPersonal"]++;
    if (row.shouldInclude === undefined || row.included === undefined) policy.notReviewed++;
    else if (row.shouldInclude) policy[row.included ? "correctIncluded" : "falseExcluded"]++;
    else policy[row.included ? "falseIncluded" : "correctExcluded"]++;
  }
  const ratio = (a, b) => b ? Number((a / b * 100).toFixed(1)) : null;
  return {
    sampleSize: rows.length, confusion, policy,
    personalPrecisionPercent: ratio(confusion.truePersonal, confusion.truePersonal + confusion.falsePersonal),
    personalRecallPercent: ratio(confusion.truePersonal, confusion.truePersonal + confusion.missedPersonal),
    note: "Only labelled samples are measured; results are not population estimates without a representative sampling plan.",
  };
}
