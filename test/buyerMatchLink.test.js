import test from "node:test";
import assert from "node:assert/strict";
import { buyerRequirementFromHash, buyerSearchPayload } from "../dashboard/src/buyerMatchLink.js";

test("linked criteria round trip without customer data or null turning into zero", () => {
  const hash = `#filters=${encodeURIComponent(JSON.stringify({ transactionType: "rent", locations: ["نارمک"], minArea: null, maxArea: 90, customerName: "private" }))}`;
  const form = buyerRequirementFromHash(hash, {});
  assert.equal(form.transactionType, "rent");
  assert.deepEqual(form.locations, ["نارمک"]);
  assert.equal(form.customerName, undefined);
  assert.equal(buyerSearchPayload(form).minArea, null);
  assert.equal(buyerSearchPayload(form).maxArea, 90);
});

test("invalid and oversized hashes are ignored", () => {
  assert.equal(buyerRequirementFromHash("#filters=%7B", {}), null);
  assert.equal(buyerRequirementFromHash(`#filters=${"x".repeat(13000)}`, {}), null);
});
