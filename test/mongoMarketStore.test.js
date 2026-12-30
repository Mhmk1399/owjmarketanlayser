import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MongoMarketStore } from "../src/storage/mongoMarketStore.js";
import { Listing } from "../src/models/listing.js";
import { ListingObservation } from "../src/models/listingObservation.js";
import { CrawlRun, ServiceState } from "../src/models/crawlState.js";
import { toPublicMarketListing } from "../src/collector/publicListing.js";

const logger = { info() {}, warn() {}, error() {}, debug() {} };

test("online ridge checkpoints transfer only changed fields and still save the full compatibility snapshot", async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "owj-model-checkpoint-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, "model.json");
  let fields;
  let active = { modelId: "current", version: "v1", generatedAt: new Date("2026-11-01"), artifact: {} };
  let expected;
  const model = {
    findOne: () => ({ lean: () => active, select(projection) {
      assert.deepEqual(projection, { modelId: 1, version: 1, generatedAt: 1 });
      return { lean: () => active };
    } }),
    async updateOne(filter, update) {
      expected = filter;
      fields = update.$set;
      active = { ...active, generatedAt: fields.generatedAt };
      return { matchedCount: 1 };
    },
  };
  const store = new MongoMarketStore({ model: file }, logger, { modelVersionModel: model });
  const artifact = { locationModelVersion: "v1", updatedAt: new Date().toISOString(),
    models: { "global:sale": { count: 2 }, "area:123": { count: 1 }, "area:456": { count: 1 } },
    seenFingerprints: { "one:123": "time1", "two:456": "time2" } };
  const changes = { modelKeys: ["global:sale", "area:456"], fingerprints: ["two:456"] };
  await store.readModelState();
  await store.saveModelState(artifact);
  assert.deepEqual(fields.artifact, artifact);
  const previousGenerationDate = fields.generatedAt;
  await store.saveModelState(artifact, changes);
  assert.deepEqual(expected, { modelId: "current", status: "active", generatedAt: previousGenerationDate });
  assert.ok(fields.generatedAt > previousGenerationDate);
  assert.deepEqual(fields, { generatedAt: active.generatedAt, dataset: { count: 2 }, metrics: { modelCount: 3 },
    "artifact.updatedAt": artifact.updatedAt, "artifact.models.global:sale": { count: 2 },
    "artifact.models.area:456": { count: 1 }, "artifact.seenFingerprints.two:456": "time2" });
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), artifact);
  active.modelId = "another-generation";
  await assert.rejects(store.saveModelState(artifact, changes), { code: "online-model-conflict" });
});

function listing(now = "2026-10-26T00:00:00.000Z") {
  return toPublicMarketListing({
    token: "mongo-one", url: "https://divar.ir/v/mongo-one", title: "خانه",
    description: "متن عمومی", category: "real-estate", subcategory: "buy-residential-apartment",
    city: "تهران", neighborhood: "ونک", sourceNeighborhoodSlug: "vanak",
    extractionSource: "posts-v2", attributes: [], property: { area: 80, constructionYear: 1400, rooms: 2 },
    pricing: { price: 8_000_000_000 }, amenities: {},
    advertiser: { type: "personal", isBusiness: false }, images: [],
    coordinates: { latitude: 35.7, longitude: 51.4, source: "posts-v2" }, quality: { score: 100, missingFields: [] },
  }, null, now, { category: "buy-apartment", expectedSubcategory: "buy-residential-apartment", area: null });
}

test("Mongo listing cache remains bounded and evicts the oldest cached listing", () => {
  const store = new MongoMarketStore({}, logger, { listingCacheLimit: 2, processRole: "api" });
  const status = store.hydrateListingCache([
    { token: "newest", lastSeenAt: "2026-11-03T00:00:00.000Z" },
    { token: "older", lastSeenAt: "2026-11-02T00:00:00.000Z" },
  ], 50_000);
  assert.deepEqual(status, {
    role: "api", cachedListings: 2, totalListings: 50_000,
    limit: 2, complete: false, authority: "mongodb",
  });
  store.cacheListing({ token: "latest", lastSeenAt: "2026-11-04T00:00:00.000Z" });
  assert.deepEqual([...store.listings.keys()], ["newest", "latest"]);
  assert.equal(store.getListing("older"), null);
});

test("Mongo lifecycle reconciliation streams completed-area records independently of cache contents", async () => {
  const updates = [];
  const rows = [
    { token: "missing-one", subcategory: "buy-residential-apartment", contentFingerprint: "a".repeat(64), pricing: { price: 1 }, lastSeenAt: "2026-11-20T00:00:00.000Z",
      crawlPartition: { area: { id: 101 } }, lifecycle: { status: "active", consecutiveMisses: 0, lastDiscoveredAt: null } },
    { token: "rental", subcategory: "rent-residential-apartment", crawlPartition: { area: { id: 101 } } },
    { token: "unknown", crawlPartition: { area: { id: 101 } } },
    { token: "observed-one", subcategory: "buy-residential-apartment", contentFingerprint: "b".repeat(64), pricing: { price: 1 }, lastSeenAt: "2026-11-20T00:00:00.000Z",
      crawlPartition: { area: { id: 101 } }, lifecycle: { status: "active", consecutiveMisses: 0, lastDiscoveredAt: null } },
    { token: "policy-excluded", subcategory: "buy-residential-apartment", crawlPartition: { area: { id: 101 } }, lifecycle: { status: "removed", removalReason: "policy", consecutiveMisses: 3 } },
  ];
  const query = {
    select() { return this; }, lean() { return this; },
    cursor() { return (async function* () { for (const row of rows) yield row; }()); },
  };
  const listingModel = {
    find() { return query; },
    async updateOne(filter, update) { updates.push({ filter, update }); return { matchedCount: 1 }; },
  };
  const store = new MongoMarketStore({}, logger, { listingModel, listingCacheLimit: 1 });
  const result = await store.reconcileLifecycle({
    runId: "cycle-one", observedTokens: ["observed-one"], completedAreaIds: [101], removalThreshold: 3,
  });
  assert.equal(updates.length, 1);
  assert.equal(updates[0].filter.token, "missing-one");
  assert.equal(updates[0].update.$set.lifecycle.status, "not-seen");
  assert.equal(result.notSeen, 1);
  assert.equal(store.getListing("missing-one").lifecycle.lastReconciledCycleId, "cycle-one");
});

test("Mongo listing pages apply filters, stable ordering, skip and a 40-item limit in MongoDB", async () => {
  const calls = [];
  const chain = {
    sort(value) { calls.push(["sort", value]); return this; },
    skip(value) { calls.push(["skip", value]); return this; },
    limit(value) { calls.push(["limit", value]); return this; },
    maxTimeMS() { return this; },
    async lean() { return [{ _id: "private-id", token: "listing-41" }]; },
  };
  const listingModel = {
    countDocuments(filter) { calls.push(["count", filter]); return { maxTimeMS() { return Promise.resolve(81); } }; },
    find(filter) { calls.push(["find", filter]); return chain; },
  };
  const store = new MongoMarketStore({}, logger, { listingModel });
  const result = await store.queryListings({ offset: 40, limit: 100, districts: ["ونک", "قلهک"], status: "active", query: "a.b" });
  assert.equal(result.total, 81);
  assert.deepEqual(result.listings, [{ token: "listing-41" }]);
  assert.deepEqual(calls[0][1], calls[1][1]);
  assert.ok(calls[0][1].$and.some((item) => item["lifecycle.status"] === "active"));
  assert.ok(calls[0][1].$and.some((item) => item.$or?.[0]?.district?.$in?.includes("ونک")));
  assert.ok(calls[0][1].$and.some((item) => item.$or?.[0]?.title?.$regex === "a\\.b"));
  assert.deepEqual(calls.slice(2), [
    ["sort", { lastSeenAt: -1, token: 1 }], ["skip", 40], ["limit", 40],
  ]);
});

test("Mongo catalog score filters use the active model and attach matching score metadata", async () => {
  const listingChain = {
    sort() { return this; }, skip() { return this; }, limit() { return this; },
    maxTimeMS() { return this; },
    async lean() { return [{ _id: "id", token: "scored-one", lastSeenAt: new Date() }]; },
  };
  const scoreChain = {
    select() { return this; }, limit() { return this; },
    maxTimeMS() { return this; },
    async lean() { return [{ token: "scored-one", recommendation: 82, confidence: 75, risk: 12, band: "strong-value", rank: 1 }]; },
  };
  const activeChain = { select() { return this; }, async lean() { return { modelId: "active-model" }; } };
  const listingModel = {
    countDocuments() { return { maxTimeMS() { return Promise.resolve(1); } }; },
    find() { return listingChain; },
  };
  const store = new MongoMarketStore({}, logger, {
    listingModel,
    catalogExcludedListingTokens: ["fixture"],
    modelVersionModel: { findOne() { return activeChain; } },
    listingScoreModel: { find(filter) {
      assert.equal(filter.modelId, "active-model");
      assert.deepEqual(filter.token, { $nin: ["fixture"] });
      assert.deepEqual(filter.recommendation, { $gte: 70 });
      assert.deepEqual(filter.risk, { $lte: 30 });
      return scoreChain;
    } },
  });
  const result = await store.queryListings({ minScore: 70, maxRisk: 30 });
  assert.equal(result.total, 1);
  assert.equal(result.listings[0].marketScore.recommendation, 82);
});

test("Mongo store persists the listing before updating its cache and records changes in Mongo", async () => {
  const calls = [];
  const listingModel = { async updateOne(filter, value) { calls.push(["listing", filter, value]); } };
  const observationModel = { async updateOne(filter, value, options) { calls.push(["observation", { filter, value, options }]); } };
  const store = new MongoMarketStore({}, logger, { mongoUri: "mongodb://example", listingModel, observationModel });
  const value = listing();
  const result = await store.upsertListing({ ...value, contactPhone: "private", contactRetryAt: new Date() }, "run-one");
  assert.ok(calls[0][2].$set);
  assert.doesNotMatch(JSON.stringify({ result, calls }), /contactPhone|contactRetryAt/);
  assert.deepEqual(calls.map(([kind]) => kind), ["listing", "observation"]);
  assert.equal(result.listing.lifecycle.lastConfirmedRunId, "run-one");
  assert.equal(store.getListing("mongo-one").token, "mongo-one");
  assert.equal(calls[1][1].value.$setOnInsert.snapshot.description, "متن عمومی");
});

test("ListingObservation is strict and validates a complete public snapshot", async () => {
  const value = listing();
  await new ListingObservation({
    token: value.token, observedAt: value.lastSeenAt, runId: "run-one",
    eventType: "created", contentFingerprint: value.contentFingerprint, snapshot: value,
  }).validate();
  assert.throws(() => new ListingObservation({ unexpected: true }), /strict mode/i);
});

test("Listing validates the enriched Neshan nearby and pedestrian route allowlist", async () => {
  const value = listing();
  value.nearbyPlaces = [{
    category: "metro-station", layer: "metro_entrance", title: "ایستگاه مترو",
    address: null, coordinates: { latitude: 35.701, longitude: 51.401 },
    distanceMeters: 420, straightLineDistanceMeters: 300,
    nearbyDistanceMeters: 450, nearbyDurationSeconds: 90,
    routeDistanceMeters: 420, routeDurationSeconds: 310, routeMode: "pedestrian",
    poiHash: "safe_public_poi_hash", source: "neshan-nearby",
    fetchedAt: "2026-10-31T00:00:00.000Z",
  }];
  await new Listing(value).validate();
  const unsafe = new Listing({ ...value, nearbyPlaces: [{ ...value.nearbyPlaces[0], phone: "021000" }] });
  await assert.rejects(() => unsafe.validate(), /StrictModeError|strict mode/i);
});

function operationalState() {
  return {
    schemaVersion: "1.0.0", updatedAt: "2026-10-26T00:00:00.000Z",
    crawl: {
      status: "completed", runId: "run-one", startedAt: "2026-10-25T23:00:00.000Z",
      endedAt: "2026-10-26T00:00:00.000Z", partition: null, area: null,
      areasTotal: 2, areasCompleted: 2, discovered: 10, queued: 10, processed: 10,
      successful: 10, failed: 0, recovered: 0, retries: 0, skippedFresh: 0,
      newListings: 3, refreshedListings: 7, scoringReady: 10, historyOnly: 0,
      lifecycle: {}, requestBudget: { total: 20, lastMinute: 5, byKind: { "api:get": 20 }, maxPerRun: 5000, maxPerMinute: 24 },
      completeness: { status: "complete", areaCoverage: 100, detailCoverage: 100, failedDetails: 0, stopRequested: false },
      cooldownUntil: null, changed: 5, contactEndpointAttempts: 0, httpWarnings: {},
      lastListingToken: "mongo-one", error: null,
    },
    planning: { areaOffset: 2, nextAreaOffset: 2 },
  };
}

test("operational state and crawl-run schemas validate the persisted crawler shape", async () => {
  const state = operationalState();
  state.crawl.filtered = 2;
  await new ServiceState({ key: "crawler", ...state }).validate();
  await new CrawlRun({
    runId: state.crawl.runId, startedAt: state.crawl.startedAt, endedAt: state.crawl.endedAt,
    status: state.crawl.status, updatedAt: state.updatedAt, snapshot: state.crawl,
  }).validate();
});

test("Mongo store writes current service state and crawl history together", async () => {
  const calls = [];
  const model = (kind) => ({ async replaceOne(filter, value) { calls.push({ kind, filter, value }); } });
  const store = new MongoMarketStore({}, logger, {
    mongoUri: "mongodb://example", listingModel: {}, observationModel: {},
    serviceStateModel: model("state"), crawlRunModel: model("run"),
  });
  await store.saveServiceState(operationalState());
  assert.deepEqual(calls.map((item) => item.kind), ["state", "run"]);
  assert.equal(calls[1].value.runId, "run-one");
});

test("valuation distinguishes a missing model from a missing listing without fabricating a price", async () => {
  const chain = (value) => ({ select() { return this; }, maxTimeMS() { return this; }, async lean() { return value; } });
  const storeWithoutModel = new MongoMarketStore({}, logger, {
    modelVersionModel: { findOne() { return chain(null); } },
    listingModel: { findOne() { return chain({ lastSeenAt: new Date(), quality: { outcome: "scoring-ready" } }); } },
  });
  const noModel = await storeWithoutModel.listingValuation("one");
  assert.equal(noModel.valuationStatus, "no-active-model");
  assert.equal(noModel.estimatedPrice, null);

  const missingListing = new MongoMarketStore({}, logger, {
    modelVersionModel: { findOne() { return chain({ modelId: "model", version: "v1", generatedAt: new Date() }); } },
    listingModel: { findOne() { return chain(null); } },
  });
  const missing = await missingListing.listingValuation("absent");
  assert.equal(missing.valuationStatus, "missing-listing");
  assert.equal(missing.estimatedPrice, null);
});

test("valuation uses the detail check instead of recent discovery and never returns a history-only estimate", async () => {
  const chain = (value) => ({ select() { return this; }, maxTimeMS() { return this; }, async lean() { return value; } });
  let outcome = "scoring-ready";
  const store = new MongoMarketStore({}, logger, {
    modelVersionModel: { findOne: () => chain({ modelId: "model", version: "v1", generatedAt: new Date() }) },
    listingModel: { findOne: () => chain({ lastSeenAt: new Date(), lifecycle: { status: "active", detailFetchedAt: new Date(Date.now() - 20 * 86400000) }, quality: { outcome } }) },
    listingScoreModel: { findOne: () => chain({ generatedAt: new Date(), recommendation: 80, confidence: 60, snapshot: { valuation: { predictedPrice: 100 } } }) },
  });
  const oldDetail = await store.listingValuation("one");
  assert.equal(oldDetail.valuationStatus, "stale");
  assert.ok(new Date(oldDetail.dataFreshness) < new Date(oldDetail.lastSeenAt));
  outcome = "history-only";
  const insufficient = await store.listingValuation("one");
  assert.equal(insufficient.valuationStatus, "insufficient-market-data");
  assert.equal(insufficient.estimatedPrice, null);
});

test("listing evidence fetches only page tokens and run ids; failed score reads remain unavailable", async () => {
  const calls = [];
  const chain = (value) => ({ select() { return this; }, maxTimeMS() { return this; }, limit() { return this; }, async lean() { return value; } });
  const store = new MongoMarketStore({}, logger, {
    crawlRunModel: { find: (query) => { calls.push(query); return chain([{ runId: "r1", status: "completed", snapshot: { completeness: { status: "partial" } } }]); } },
    modelVersionModel: { findOne: () => chain({ modelId: "m1" }) },
    listingScoreModel: { find: (query) => { calls.push(query); return chain([{ token: "one", confidence: 60, recommendation: 75 }]); } },
  });
  const result = await store.listingEvidenceBatch([{ token: "one", lifecycle: { lastConfirmedRunId: "r1" } }]);
  assert.deepEqual(calls, [{ runId: { $in: ["r1"] } }, { modelId: "m1", token: { $in: ["one"] } }]);
  assert.equal(result.runs.get("r1").snapshot.completeness.status, "partial");
  assert.equal(result.scores.get("one").recommendation, 75);
  assert.equal(result.scoreAvailable, true);
  store.modelVersionModel.findOne = () => { throw new Error("offline"); };
  assert.equal((await store.listingEvidenceBatch([{ token: "one" }])).scoreAvailable, false);
});
