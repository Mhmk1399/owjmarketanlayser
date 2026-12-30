import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { createAnalyticsServer } from "../src/api/server.js";
import { MARKET_PREFIX } from "../src/api/marketRoutes.js";
import ScoringScenario from "../src/models/scoringScenario.js";
import { normalizeRules, ruleMatches, scenarioFacts, scenarioFields } from "../src/scoring/scenarioFields.js";
import { scenarioMembershipRequest, scenarioScope } from "../src/scoring/scenarioAccess.js";
import { scenarioDocument, normalizeScenarioConfig } from "../src/scoring/scenarioService.js";
import { previewScenario, scenarioWorkshop } from "../src/scoring/scenarioWorkshop.js";

const manager = "a".repeat(24);
const consultant = "b".repeat(24);
const outside = "c".repeat(24);
const inactive = "d".repeat(24);
const reader = ["analytics:read"];
const operator = [...reader, "analytics:operate"];
const admin = [...operator, "analytics:admin"];
const members = [{ id: consultant, name: "مشاور", active: true }, { id: inactive, name: "غیرفعال", active: false }];
const principal = (scopes = operator) => scenarioScope({ principal: manager, scopes, scenarioMembers: members });

test("scenario access follows the assigned person's current reporting tree", () => {
  const scope = principal();
  assert.deepEqual(scope.filter.assignedTo.$in, [null, manager, consultant, inactive]);
  assert.deepEqual(principal(reader).filter.assignedTo.$in, [null, manager]);
  assert.deepEqual(principal(admin).filter, { active: true });
  assert.equal(scope.assignment({}).assignedTo, manager);
  assert.deepEqual(scope.assignment({ assignedTo: consultant, createdBy: outside }),
    { createdBy: manager, assignedTo: consultant });
  for (const assignedTo of [outside, inactive, null, "", { $ne: null }]) {
    assert.throws(() => scope.assignment({ assignedTo }), { status: 403 });
  }
  assert.equal(scope.editable({}), false);
  assert.equal(principal(admin).editable({}), true);
  assert.throws(() => scope.assignment({ assignedTo: consultant }, { assignedTo: outside }), { status: 403 });
  const persisted = { assignedTo: consultant, createdBy: outside };
  assert.deepEqual(scope.assignment({}, persisted), persisted);
  for (const path of ["/catalog", "/catalog/facets", "/catalog/districts", "/scoring-scenarios/options",
    "/scoring-scenarios/:id/scores", "/listings/:token/scenario-scores"]) {
    assert.equal(scenarioMembershipRequest({ path }, "GET", "selected"), "scope");
  }
  assert.equal(scenarioMembershipRequest({ path: "/catalog" }, "GET", "all"), undefined);
  assert.equal(scenarioMembershipRequest({ path: "/scoring-scenarios" }, "POST"), "roster");
});

test("unified property rules preserve zero, false and unknowns and reject invalid comparisons", async () => {
  const rules = normalizeRules([
    { field: "floor", min: 0, max: 0 }, { field: "lift", value: false },
    { field: "deedType", value: "تک برگ" }, { field: "parentType", value: "residentialSale" },
    { field: "tradeType", value: "Apartment" }, { field: "imageCount", max: 0 },
    { field: "heatingSystem", value: "پکیج" }, { field: "heating", value: true },
    { field: "pricePerMeter", max: 250000000 },
  ]);
  const facts = scenarioFacts({
    title: "ونک", subcategory: "buy-residential-apartment", property: { floor: 0 }, amenities: { elevator: false, heating: true },
    propertyDetails: { deedType: "تک‌برگ", heating: "پكيج" }, imageCount: 0, pricing: { pricePerMeter: 250000000 },
  }, {});
  assert.ok(rules.every(rule => ruleMatches(rule, facts)));
  assert.equal(ruleMatches(rules[1], {}), false);
  assert.equal(ruleMatches(rules[0], {}), false);
  assert.equal(new Set(scenarioFields.map(field => field.key)).size, scenarioFields.length);
  for (const rule of [
    { field: "contact", value: "private" }, { field: "lift", value: "false" }, { field: "floor", min: "0" },
    { field: "area", max: 20, min: 30 }, { field: "area", min: 20, points: 101 }, { field: "rooms" },
    { field: "title", value: { $regex: ".*" } }, { field: "type", value: "invalid" }, { field: "title", value: "\u200C" },
    { field: "parking", value: true, required: false, points: 0 },
  ]) assert.throws(() => normalizeRules([rule]), { status: 400 });
  assert.throws(() => normalizeRules([rules[0], rules[0]]), { status: 400 });
  const input = scenarioDocument({ name: "نمونه", config: { rules } });
  const value = new ScoringScenario({ ...input, ...principal().assignment({ assignedTo: consultant }) });
  await value.validate();
  const stored = value.toObject({ flattenMaps: true });
  assert.equal(stored.assignedTo, consultant);
  assert.deepEqual(stored.config.rules, rules);
});

test("scenario preview and saved order use the same scored and phone-eligible rows and observed attributes", async () => {
  const document = { scoringVersion: "v1", listings: ["one", "two", "kashano_three", "missing-phone"].map((token, i) => ({
    token, rank: i + 1, title: "ملک", neighborhood: "ونک", amenities: { parking: 1 }, property: { floor: 2 },
    scores: { recommendation: 75, dealValue: 75, risk: 5, confidence: 90 },
  })) };
  let reads = 0;
  const store = {
    async *scenarioRows(projection) {
      reads++;
      assert.equal(projection.contactPhone, undefined);
      assert.equal(projection.propertyDetails, 1);
      for (const [i, token] of ["one", "two", "kashano_three", "never-scored"].entries()) {
        yield { _id: String(i).repeat(24), token, property: { floor: i === 1 ? undefined : 2 },
          amenities: { parking: i === 2 }, description: "non-returned text", pricing: { price: 5000000 } };
      }
    },
  };
  const config = normalizeScenarioConfig({ rules: [
    { field: "floor", min: 2 }, { field: "parking", value: true, required: false, points: 9 },
  ] });
  const engine = scenarioWorkshop(store);
  const loaded = await engine.load(document);
  const preview = previewScenario(document, loaded, config, false);
  assert.equal(preview.total, 3);
  assert.equal(preview.matched, 2);
  assert.equal(preview.listings[0].token, "p_" + "2".repeat(24));
  assert.equal(preview.listings[0].adjustment, 9);
  assert.doesNotMatch(JSON.stringify(preview), /non-returned|kashano|missing-phone|never-scored/);
  const ranking = await engine.calculate(document, { config, scenarioId: "test" });
  assert.equal(reads, 1);
  assert.deepEqual(ranking.rows.map(row => row.token), ["kashano_three", "one"]);
  assert.deepEqual(ranking.rows.map(row => row.scenario.recommendation), preview.listings.map(row => row.recommendation));
  assert.equal(ranking.rows[0].scores.risk, 5);
  assert.equal(ranking.rows[0].facts, undefined);
});

test("delegated scenario saves, options, ranking, facets and detail recheck the current assignee scope", async t => {
  const documents = [];
  let reports = members;
  const scoped = filter => documents.filter(row =>
    (filter.assignedTo?.$in ?? [row.assignedTo]).includes(row.assignedTo) &&
    (!filter.scenarioId || filter.scenarioId === row.scenarioId));
  const store = {
    scoringScenarioModel: {
      create: async input => {
        const document = new ScoringScenario(input);
        await document.validate();
        documents.push(document.toObject({ flattenMaps: true }));
        return document;
      },
      find: filter => ({ sort() { return this; }, select() { return this; }, lean: async () => scoped(filter) }),
      findOne: filter => ({ lean: async () => scoped(filter)[0] }),
    },
    catalogRows: async () => new Map(),
    activeScoringVersion: async () => "v1",
    latestScoredListings: async () => ({
      model: { version: "v1" },
      listings: [{ token: "one", title: "ونک", neighborhood: "ونک",
        scores: { confidence: 90, risk: 10, recommendation: 60, dealValue: 80 } }],
    }),
    async *scenarioRows() { yield { token: "one", _id: "a".repeat(24), property: { floor: 3 } }; },
    queryListings: async ({ rankedTokens, scenarioScores, catalog }) => {
      assert.deepEqual(rankedTokens, ["one"]);
      assert.ok(Number.isFinite(scenarioScores[0]));
      return catalog.mode === "facets" ? { districts: ["ونک"] } : { total: 0, listings: [] };
    },
  };
  const server = createAnalyticsServer({
    identityAdapter: {
      enabled: false, client: { configured: true, async status(input) {
        return { subject: manager, scopes: operator, accountStatus: "active",
          scenarioMembers: input.scenarioScope ? reports : [] };
      } },
    },
    store, config: { apiOnly: true, paths: {}, security: { webServiceToken: "scenario-service" } },
    logger: { info() {}, warn() {}, error() {} },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + MARKET_PREFIX;
  const call = (path, body) => fetch(url + path, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer scenario-service", "x-owj-service": "owj-web",
      "x-owj-subject": manager, "x-owj-authorization-established-at": new Date(Date.now() - 60000).toISOString(),
      "content-type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  const criteria = { name: "طبقه سوم", assignedTo: consultant, config: { rules: [{ field: "floor", min: 3 }] } };
  const preview = await (await call("/scoring-scenarios/preview", criteria)).json();
  assert.equal(preview.matched, 1);
  assert.match(preview.listings[0].token, /^p_/);
  assert.equal((await call("/scoring-scenarios", { ...criteria, assignedTo: outside })).status, 403);
  const saved = await (await call("/scoring-scenarios", criteria)).json();
  assert.equal(saved.assignedTo, consultant);
  assert.equal(saved.createdBy, undefined);
  const selected = "?scenario=" + saved.scenarioId;
  assert.deepEqual(await (await call("/catalog/facets" + selected)).json(), { districts: ["ونک"] });
  assert.equal((await (await call("/listings/one/scenario-scores")).json()).scores[0].recommendation, preview.listings[0].recommendation);
  assert.equal((await (await call("/scoring-scenarios/options")).json()).scenarios.length, 1);
  reports = [];
  assert.deepEqual((await (await call("/scoring-scenarios")).json()).scenarios, []);
  assert.deepEqual((await (await call("/scoring-scenarios/options")).json()).scenarios, []);
  assert.deepEqual((await (await call("/listings/one/scenario-scores")).json()).scores, []);
  for (const suffix of ["/catalog" + selected, "/catalog/districts" + selected, "/catalog/facets" + selected,
    "/scoring-scenarios/" + saved.scenarioId + "/scores"]) {
    assert.equal((await call(suffix)).status, 404);
  }
});
