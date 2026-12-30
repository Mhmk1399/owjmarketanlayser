import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ScoringScenario } from "../src/models/scoringScenario.js";
import {
  calculateSavedScenario,
  normalizeScenarioConfig,
  scenarioDocument,
} from "../src/scoring/scenarioService.js";
import { DEFAULT_SCORING_CONFIG } from "../src/scoring/scoringWorkshopModel.js";
import { createAnalyticsServer } from "../src/api/server.js";
import { buildScoreDetail, buildScoringWorkshop } from "../src/api/scoringViews.js";
import { MongoMarketStore } from "../src/storage/mongoMarketStore.js";

const scoredDocument = {
  scoringVersion: "test-v1",
  listings: [
    { token: "a", rank: 1, title: "A", neighborhood: "A", property: {}, amenities: {},
      scores: { modelValue: 90, nearbyValue: 80, localPosition: 70, confidence: 80, risk: 10, recommendation: 70, band: "promising" } },
    { token: "b", rank: 2, title: "B", neighborhood: "B", property: {}, amenities: {},
      scores: { modelValue: 40, nearbyValue: 60, localPosition: 90, confidence: 90, risk: 10, recommendation: 55, band: "fair" } },
  ],
};

test("saved scoring scenario validates and recalculates ranked results", async () => {
  const scenario = scenarioDocument({ name: "Local priority", config: {
    ...DEFAULT_SCORING_CONFIG, modelValue: 0, nearbyValue: 0, localPosition: 100,
  } }, scoredDocument.scoringVersion, null, "2026-10-28T00:00:00.000Z");
  await new ScoringScenario(scenario).validate();
  const calculated = calculateSavedScenario(scoredDocument, scenario);
  assert.equal(calculated.rows[0].token, "b");
  assert.equal(calculated.rows[0].scenario.rank, 1);
});

test("scenario configuration rejects invalid thresholds and clamps neighborhood scores", () => {
  assert.throws(() => normalizeScenarioConfig({
    ...DEFAULT_SCORING_CONFIG, strongThreshold: 50, promisingThreshold: 60,
  }), /thresholds/);
  const config = normalizeScenarioConfig({
    ...DEFAULT_SCORING_CONFIG, neighborhoodScores: { A: 150, B: -10 },
  });
  assert.deepEqual(config.neighborhoodScores, { A: 100, B: 0 });
});

test("scoring scenario model is strict", () => {
  const scenario = scenarioDocument({ name: "Strict scenario", config: DEFAULT_SCORING_CONFIG }, "test-v1");
  assert.throws(() => new ScoringScenario({ ...scenario, unexpected: true }), /strict mode/i);
});

test("scenario validation reports bad names, malformed numbers and unpersistable Mongo map keys", () => {
  assert.throws(() => scenarioDocument({ name: ["example"] }), { status: 400, code: "invalid-scenario-name" });
  for (const modelValue of [false, null, [], ""]) {
    assert.throws(() => normalizeScenarioConfig({ modelValue }), { status: 400, code: "invalid-scenario-config" });
  }
  assert.throws(() => normalizeScenarioConfig({ neighborhoodScores: { "a.b": 40 } }), { status: 400 });
});

const logger = { info() {}, warn() {}, error() {} };

test("an empty Mongo score set cannot resurrect a retired file snapshot", async t => {
  const dir = await mkdtemp(join(tmpdir(), "owj-retired-scores-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const scoredListings = join(dir, "scores.json");
  await writeFile(scoredListings, JSON.stringify(scoredDocument));
  const server = createAnalyticsServer({
    store: { latestScoredListings: async () => ({ model: null, listings: [] }) },
    config: { paths: { scoredListings }, security: { analystToken: "reader" } },
    logger, identityAdapter: { enabled: false },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch("http://127.0.0.1:" + server.address().port + "/score-details/a", {
    headers: { authorization: "Bearer reader" },
  });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "scores-not-generated");
});
const findResult = (value) => ({
  maxTimeMS() { return this; }, select() { return this; }, sort() { return this; },
  allowDiskUse() { return this; }, lean: async () => value,
});

test("compact Mongo score imports recover real listing features for both workshop and persisted scenarios", async () => {
  const listing = {
    token: "legacy", title: "ونک", neighborhood: "ونک", subcategory: "buy-residential-apartment",
    coordinates: { latitude: 35.7, longitude: 51.4 },
    pricing: { price: 8_000_000_000, pricePerMeter: 100_000_000 },
    property: { area: 80, rooms: 2, constructionYear: 1400, floor: 4, totalFloors: 4, unitsPerFloor: 1 },
    amenities: { elevator: true, parking: false },
  };
  const score = {
    token: "legacy", rank: 1, recommendation: 65, confidence: 80, risk: 10,
    dealValue: 75, band: "promising", propertyQuality: 73, snapshot: { valuation: { predictedPrice: 123 } },
  };
  const store = new MongoMarketStore({}, logger, {
    modelVersionModel: { findOne: () => findResult({ modelId: "v1", version: "v1" }) },
    listingScoreModel: { find: () => findResult([score]) },
    listingModel: { find: () => findResult([listing]) },
  });
  const document = await store.latestScoredListings();
  const workshop = buildScoringWorkshop(document);
  assert.equal(workshop.aggregateDealCount, 1);
  assert.equal(workshop.listings[0].property.isTopFloor, true);
  assert.equal(workshop.listings[0].amenities.parking, 0);
  assert.equal(workshop.listings[0].askingPricePerMeter, 100_000_000);
  const scenario = scenarioDocument({ name: "محله", config: { modelValue: 5 } }, "v1");
  const row = calculateSavedScenario(document, scenario).rows[0];
  assert.equal(row.scenario.dealValue, score.dealValue);
  assert.ok(Number.isFinite(row.scenario.recommendation));
  assert.equal(row.scenario.neighborhoodScore, 51);
  const detail = buildScoreDetail(document, "legacy", score.snapshot);
  assert.equal(detail.listing.scores.dealValue, 75);
  assert.equal(detail.population.rank, 1);
  assert.equal(detail.listing.valuation.predictedPrice, 123);
  assert.equal(buildScoringWorkshop({ listings: [null, { token: "invalid" }] }).total, 0);
});

test("Mongo scenario pages use listing filters and rank before pagination outside the cache", async () => {
  const calls = [];
  const store = new MongoMarketStore({}, logger, {
    listingCacheLimit: 0,
    catalogExcludedListingTokens: ["fixture"],
    listingModel: { find(filter, projection) {
      calls.push(filter);
      assert.ok(filter.$and.some((part) => part.token?.$nin?.includes("fixture")));
      const rows = ["a", "c", "b"].filter((token) => filter.token.$in.includes(token));
      return findResult(rows.map((token) => projection.title ? { token, title: token } : { token }));
    } },
  });
  const result = await store.queryListings({
    rankedTokens: ["missing", "c", "b", "a"], offset: 1, limit: 1, districts: ["ونک"], minScore: 75,
  });
  assert.deepEqual(result, { total: 3, listings: [{ token: "b", title: "b" }] });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].$and.some((part) => part.$or?.some((filter) => filter.neighborhood?.$in.includes("ونک"))));
  assert.deepEqual(calls[1].token.$in, ["b"]);
});

test("HTTP operator saves and revises named scenarios, analysts can reload and select ranked files", async (t) => {
  const documents = new Map();
  const persist = async (value) => {
    const stored = new ScoringScenario(value);
    await stored.validate();
    documents.set(value.scenarioId, stored.toObject({ flattenMaps: true }));
    return stored;
  };
  let scoreReads = 0;
  const store = {
    scoringScenarioModel: {
      create: persist,
      find: () => findResult([...documents.values()]),
      findOne: ({ scenarioId }) => findResult(documents.get(scenarioId)),
      findOneAndReplace: (_filter, value) => persist(value),
    },
    activeScoringVersion: async () => "model-version",
    latestScoredListings: async () => {
      scoreReads++;
      return { model: { version: "model-version" }, listings: scoredDocument.listings };
    },
    queryListings: async ({ rankedTokens, offset, limit }) => ({
      total: rankedTokens.length, listings: rankedTokens.slice(offset, offset + limit).map((token) => ({ token })),
    }),
  };
  const server = createAnalyticsServer({ store, config: {
    paths: {}, security: { operatorToken: "operator", analystToken: "reader" },
  }, logger, identityAdapter: { enabled: false } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + "/scoring-scenarios";
  const request = (method, suffix, value, token = "operator") => fetch(url + suffix, {
    method, headers: { "content-type": "application/json", authorization: "Bearer " + token },
    body: value && JSON.stringify(value),
  });
  const input = { name: "اولویت محله", config: {
    valuationWeight: 0, propertyWeight: 0, neighborhoodWeight: 100, neighborhoodScores: { A: 0, B: 95 },
  } };
  assert.equal((await request("POST", "", input, "reader")).status, 403);
  assert.equal((await request("POST", "", { name: "x" })).status, 400);
  const saved = await request("POST", "", input);
  assert.equal(saved.status, 201);
  const data = await saved.json();
  assert.equal(data.name, input.name);
  assert.deepEqual(data.config.neighborhoodScores, { A: 0, B: 95 });
  const loaded = await (await request("GET", "", undefined, "reader")).json();
  assert.deepEqual(loaded.scenarios[0].config, data.config);
  assert.equal(scoreReads, 0);
  const path = "/" + data.scenarioId;
  const select = async () => (await (await request("GET", path + "/scores?limit=1", undefined, "reader")).json());
  const ranked = await select();
  assert.equal(ranked.total, 2);
  assert.equal(ranked.listings[0].token, "b");
  const update = { ...input, config: { ...input.config, neighborhoodScores: { A: 95, B: 0 } } };
  assert.equal((await request("PUT", path, update)).status, 200);
  assert.equal((await select()).listings[0].token, "a");
});
