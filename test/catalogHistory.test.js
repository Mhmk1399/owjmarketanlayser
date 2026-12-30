import test from "node:test";
import assert from "node:assert/strict";
import { catalogHistory } from "../src/api/catalogHistory.js";

const id = "0123456789abcdef01234567";
const alias = "p_" + id;
const kashanoToken = "kashano_abcdef123456";
const observedAt = new Date("2026-01-05T05:10:00Z");

function fixture(token, events = [], observations = []) {
  const reads = [];
  const row = { _id: id, token };
  const store = {
    async catalogRows([key], options) {
      assert.deepEqual(options, { identity: true });
      return token && (key === alias || key === token) ? new Map([[key, row]]) : new Map();
    },
    activityModel: { collection: { name: "activities" } },
    observationModel: { collection: { name: "observations" } },
    mongo: { connection: { db: { collection(name) {
      return {
        find(filter, { projection, maxTimeMS }) {
          const query = { name, filter, projection, maxTimeMS };
          reads.push(query);
          return {
            sort(order) { query.order = order; return this; },
            limit(count) { query.count = count; return this; },
            // Deliberately ignore projections to exercise the output allowlist.
            async toArray() { return name.endsWith("activities") ? events : observations; },
          };
        },
      };
    } } } },
  };
  return { store, reads };
}

test("staff history resolves the active Kashano alias and returns only dates, availability and prices", async () => {
  const metadata = { token: kashanoToken, runId: "private", contactPhone: "private", contentFingerprint: "private" };
  const { store, reads } = fixture(kashanoToken, [
    { ...metadata, observedAt, type: "price-changed", basis: "public-observation", price: 1800, previousPrice: 2000 },
  ], [{
    ...metadata, observedAt, eventType: "changed",
    snapshot: { ...metadata, lifecycle: { status: "active", lastConfirmedRunId: "private" },
      pricing: { price: 1800, pricePerMeter: 30, deposit: null, rent: 0, notes: "private" },
      publication: { at: observedAt, source: "kashano", text: "private" }, ciphertext: "private" },
  }]);

  const before = new Date("2026-01-06T00:00:00Z");
  assert.deepEqual(await catalogHistory(store, alias, { limit: 500, before }), {
    schemaVersion: "1.0.0", token: alias,
    events: [{ observedAt: observedAt.toISOString(), type: "price-changed", basis: "public-observation",
      price: 1800, previousPrice: 2000 }],
    observations: [{ observedAt: observedAt.toISOString(), type: "changed", status: "active",
      price: 1800, pricePerMeter: 30, deposit: null, rent: 0, publication: { at: observedAt.toISOString() } }],
  });
  assert.deepEqual(reads.map(read => read.name), ["kashano_activities", "kashano_observations"]);
  for (const read of reads) {
    assert.deepEqual(read.filter, { token: kashanoToken, observedAt: { $lt: before } });
    assert.deepEqual(read.order, { observedAt: -1 });
    assert.equal(read.count, 100);
    assert.ok(read.maxTimeMS > 0 && read.maxTimeMS <= 4000);
    assert.equal(read.projection._id, 0);
    assert.doesNotMatch(JSON.stringify(read.projection), /contact|private|source|runId|fingerprint|"snapshot"/i);
  }
});

test("forbidden, malformed, missing or dormant catalog requests never read history collections", async () => {
  const { store, reads } = fixture(null);
  assert.equal(await catalogHistory(store, alias), null);
  assert.equal(await catalogHistory(store, kashanoToken, { admin: true }), null);
  assert.deepEqual(reads, []);
  const forbidden = { catalogRows: () => assert.fail("lookup should have been skipped") };
  for (const token of [kashanoToken, "", "../private", { $gt: "" }]) {
    assert.equal(await catalogHistory(forbidden, token), null);
  }
  await assert.rejects(() => catalogHistory(forbidden, alias, { before: "invalid" }), /invalid-history-date/);
});

test("legacy Divar IDs and aliases use configured collections, preserve coverage evidence and bound zero limits", async () => {
  const { store, reads } = fixture("legacy", [
    { observedAt, type: "possibly-removed", basis: "coverage-inference", runId: "divar" },
  ]);
  const result = await catalogHistory(store, "legacy", { limit: 0 });
  assert.equal(result.token, alias);
  assert.deepEqual(result.events, [{ observedAt: observedAt.toISOString(), type: "possibly-removed",
    basis: "coverage-inference", price: null, previousPrice: null }]);
  assert.deepEqual(reads.map(read => read.name), ["activities", "observations"]);
  for (const read of reads) {
    assert.deepEqual(read.filter, { token: "legacy" });
    assert.equal(read.count, 1);
  }
  assert.deepEqual(await catalogHistory(store, alias), result);
  assert.equal(reads.at(-1).count, 50);
});

test("admin lookups allow the canonical ID, while malformed snapshot fields stay private", async () => {
  const { store } = fixture(kashanoToken, [
    { type: "private", observedAt: "private", price: { text: "private" }, previousPrice: -1, basis: "private" },
  ], [{
    eventType: "private", snapshot: { pricing: { price: "private", rent: Infinity },
      lifecycle: { status: { text: "private" } }, publication: { at: "private" } },
  }]);
  const result = await catalogHistory(store, kashanoToken, { admin: true });
  assert.equal(result.token, kashanoToken);
  assert.deepEqual(result.events, [{ type: null, observedAt: null, price: null, previousPrice: null, basis: null }]);
  assert.deepEqual(result.observations, [{ observedAt: null, type: null, price: null, status: null,
    rent: null, deposit: null, pricePerMeter: null, publication: { at: null } }]);
  assert.deepEqual(await catalogHistory(store, alias, { admin: true }), result);
});
