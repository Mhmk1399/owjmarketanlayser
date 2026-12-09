import test from "node:test";
import assert from "node:assert/strict";
import { createAnalyticsServer } from "../src/api/server.js";

test("catalog and detail expose the same bounded freshness, score and run evidence", async (t) => {
  const now = new Date();
  const listing = { token: "one", coordinates: {}, lastSeenAt: now, quality: { outcome: "scoring-ready" }, lifecycle: { status: "active", detailFetchedAt: now, lastConfirmedRunId: "run" } };
  let batchCalls = 0;
  const store = {
    queryListings: async () => ({ total: 1, listings: [listing] }),
    publicListing: async () => listing,
    listingEvidenceBatch: async (items) => {
      assert.equal(items.length, 1);
      batchCalls++;
      return { scoreAvailable: true, scores: new Map([["one", { recommendation: 78, confidence: 55, generatedAt: now }]]), runs: new Map([["run", { status: "completed", snapshot: { completeness: { status: "partial", failedDetails: 1 } } }]]) };
    },
  };
  const server = createAnalyticsServer({ config: { paths: {}, security: { analystToken: "reader" } }, store, analytics: {}, crawler: {}, logger: { info() {}, warn() {}, error() {} }, identityAdapter: { enabled: false } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (url) => fetch(base + url, { headers: { authorization: "Bearer reader" } });
  const catalog = await (await request("/listings?limit=1")).json();
  const detail = await (await request("/listings/one")).json();
  assert.equal(batchCalls, 2);
  assert.deepEqual(catalog.listings[0].listingEvidence, detail.listingEvidence);
  assert.equal(detail.listingEvidence.run.completeness, "partial");
  assert.equal(detail.listingEvidence.score.status, "available");
  assert.equal(detail.listingEvidence.score.confidence, 55);
});
