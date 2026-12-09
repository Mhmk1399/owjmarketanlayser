import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAdvertiserReview } from "../src/audit/advertiserReview.js";

test("reports precision and recall separately from inclusion policy and never guesses unknown labels", () => {
  const output = evaluateAdvertiserReview([
    { id: "a", reviewedType: "personal", predictedType: "personal", shouldInclude: true, included: true },
    { id: "b", reviewedType: "personal", predictedType: "unknown", shouldInclude: true, included: false },
    { id: "c", reviewedType: "real-estate-business", predictedType: "personal", shouldInclude: false, included: true },
    { id: "d", reviewedType: "unknown", predictedType: "personal" },
  ]);
  assert.equal(output.personalPrecisionPercent, 50);
  assert.equal(output.personalRecallPercent, 50);
  assert.equal(output.confusion.unreviewable, 1);
  assert.equal(output.policy.falseIncluded, 1);
  assert.equal(output.policy.falseExcluded, 1);
  assert.equal(JSON.stringify(output).includes('"a"'), false);
});

test("rejects personal data and duplicate samples and leaves empty metrics unknown", () => {
  assert.equal(evaluateAdvertiserReview([]).personalPrecisionPercent, null);
  const row = { id: "a", reviewedType: "personal", predictedType: "personal" };
  assert.throws(() => evaluateAdvertiserReview([row, row]));
  assert.throws(() => evaluateAdvertiserReview([{ ...row, description: "private text" }]));
});
