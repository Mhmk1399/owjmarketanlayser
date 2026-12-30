import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createAnalyticsServer } from "../src/api/server.js";
import { checkMarketApi } from "../scripts/check-market-api.mjs";
import { MARKET_PREFIX, marketRoutes, resolveMarketRoute } from "../src/api/marketRoutes.js";
import { DEFAULT_SCORING_CONFIG } from "../src/scoring/scoringWorkshopModel.js";

const subject = "a".repeat(24);
const headers = {
  authorization: "Bearer mock-web-service",
  "x-owj-service": "owj-web",
  "x-owj-subject": subject,
  "x-owj-authorization-established-at": new Date(Date.now() - 60000).toISOString(),
};

async function fixture(t, { apiOnly = false, mongoUri = null, storeOverrides = {} } = {}) {
  const calls = [];
  const logs = [];
  const log = (...args) => logs.push(args);
  const state = { scopes: ["analytics:read"], calls, logs, jobs: [], promoted: [] };
  const identityAdapter = {
    enabled: false,
    client: {
      configured: true,
      async status(reference) {
        calls.push(reference);
        if (state.failure) throw state.failure;
        return { subject, accountStatus: "active", scopes: state.scopes, sessionExpiresAt: new Date(Date.now() + 60000) };
      },
    },
    authenticate() { assert.fail("delegation cannot use browser cookies"); },
    validateOrigin() { assert.fail("delegation cannot use SSO"); },
  };
  const scenario = { scenarioId: "example", name: "نمونه", active: true };
  const store = {
    catalogRows: async () => new Map(),
    queryListings() { throw new Error("never-log-private-data"); },
    scoringScenarioModel: { find: () => ({ sort: () => ({ lean: async () => [scenario] }) }) },
    queryModelVersions: async () => [{ version: 3, source: { provider: "divar" } }],
    promoteModel(id) { state.promoted.push(id); return { id }; },
    listingScoreHistory: async () => [{ recommendation: 80, provider: "kashano", url: "https://divar.ir/v/private",
      snapshot: { token: "kashano_abc", phone: "never-log-private-data" } }],
    ...storeOverrides,
  };
  const crawler = {
    snapshot() { return { status: "running", source: "divar", contactPhone: "never-log-private-data" }; },
    startAreaJob(areaId) { state.jobs.push(areaId); return { accepted: true, areaId }; },
    start() { return { started: false, reason: "crawler-busy", details: "never-log-private-data" }; },
  };
  const server = createAnalyticsServer({
    identityAdapter, store, analytics: {}, crawler,
    config: { apiOnly, mongoUri, paths: {}, security: { webServiceToken: "mock-web-service" }, neshanMapKey: "test-map-key" },
    logger: { info: log, warn: log, error: log, getRecent: () => [] },
    async onboardDivarAccount() { throw new Error("never-log-private-data"); },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  state.base = base;
  state.identity = identityAdapter.client;
  state.send = (path, opts = {}) => fetch(base + MARKET_PREFIX + path, { headers, ...opts });
  state.json = (path, data) => state.send(path, {
    method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(data),
  });
  return state;
}

test("Web can resolve its own draft keys without changing other assignment responses", async t => {
  const first = "p_" + "b".repeat(24);
  const second = "p_" + "c".repeat(24);
  const rows = new Map([
    [first, { _id: first.slice(2), token: "original-token" }],
    [second, { _id: second.slice(2), token: "kashano_example" }],
  ]);
  const { identity, send } = await fixture(t, { apiOnly: true, storeOverrides: { catalogRows: async () => rows } });
  identity.listingAssignments = async ({ tokens }) => ({
    listings: tokens.map(token => ({ token, assignedToMe: token !== "someone-else", assignees: [] })),
  });
  const request = (extra = {}) => send("/listing-assignments/summary", {
    method: "POST", headers: { ...headers, "content-type": "application/json", ...extra },
    body: JSON.stringify({ tokens: [first, second, "someone-else"] }),
  });
  const ordinary = await request();
  assert.equal(ordinary.status, 200);
  assert.equal((await ordinary.json()).listings.some(row => "assignmentKey" in row), false);
  const resolved = await request({ "x-owj-assignment-keys": "1" });
  assert.equal(resolved.status, 200);
  assert.deepEqual((await resolved.json()).listings.map(row => [row.token, row.assignmentKey]), [
    [first, "original-token"], [second, second], ["someone-else", undefined],
  ]);
});

test("API-only mode serves internal data and probes with all old browser entry points closed", async t => {
  const { base, send, identity } = await fixture(t, { apiOnly: true });
  for (const path of ["/", "/catalog", "/market.webmanifest", "/auth/v1/analytics/session",
    "/api/catalog", "/api/admin/kashano", "/dashboard", "/listings", "/scores", "/map-config"]) {
    const response = await fetch(base + path, { headers });
    assert.equal(response.status, 404, path);
    assert.deepEqual(await response.json(), { error: "not-found" });
  }
  assert.equal((await fetch(base + "/internal/v1/listings")).status, 401);
  assert.equal((await send("/scoring-scenarios")).status, 200);
  assert.equal((await send("/map-config")).status, 200);
  assert.equal((await fetch(base + "/ready")).status, 200);
  identity.configured = false;
  assert.equal((await send("/map-config")).status, 503);
  assert.equal((await fetch(base + "/ready")).status, 503);
  assert.equal((await fetch(base + "/health")).status, 200);
});

test("readiness follows Mongo connectivity independently of process health", async t => {
  const connection = { readyState: 0 };
  const { base } = await fixture(t, {
    apiOnly: true, mongoUri: "mongodb://example.invalid", storeOverrides: { mongo: { connection } },
  });
  for (const readyState of [0, 2, 1, 3, 0, 1]) {
    connection.readyState = readyState;
    const ready = await fetch(base + "/ready");
    assert.equal(ready.status, readyState === 1 ? 200 : 503);
    assert.equal((await ready.json()).storageReady, readyState === 1);
    assert.equal((await fetch(base + "/health")).status, 200);
  }
});

function example(path) {
  return path.replace(/:token|:job|:id|:slug/g, "fixture-1").replace(":index", "0");
}

test("the Web container check tests service connectivity without requesting a user or disclosing a token", async t => {
  const { base, calls } = await fixture(t, { apiOnly: true });
  const env = { OWJ_ANALYTICS_INTERNAL_BASE_URL: "http://analytics:4567", OWJ_WEB_TO_ANALYTICS_SERVICE_TOKEN: "mock-web-service" };
  const request = (url, opts) => fetch(base + new URL(url).pathname, opts);
  const lines = [];
  await checkMarketApi(env, request, line => lines.push(line));
  assert.equal(lines.length, 3);
  assert.ok(lines.every(line => line.startsWith("PASS")));
  assert.doesNotMatch(lines.join(" "), /mock-web-service/);
  await assert.rejects(checkMarketApi({ ...env, OWJ_WEB_TO_ANALYTICS_SERVICE_TOKEN: "bad" }, request,
    line => lines.push(line)), /service credentials/);
  assert.deepEqual(calls, []);
});

test("all private market routes are explicit, bounded and reject service-only access", async t => {
  const { send, calls } = await fixture(t);
  const unique = new Set();
  for (const { path, method, requiredScope } of marketRoutes) {
    const name = method + " " + path;
    assert.ok(!unique.has(name), name);
    unique.add(name);
    const route = resolveMarketRoute(method, MARKET_PREFIX + example(path));
    assert.equal(route?.path, path, name);
    assert.equal(route.requiredScope, requiredScope, name);
    const response = await send(example(path), { method, headers: { authorization: headers.authorization } });
    assert.equal(response.status, 401, name);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "invalid-delegation", requestId: response.headers.get("x-request-id") });
  }
  for (const path of ["", "/", "/auth/v1/analytics/session", "/api/internal/collector", "/internal/v1/listings",
    "/listing-assignments/summary", "/catalog/abc%2Fdef", "/catalog/id/photos/100", "/catalog/" + "a".repeat(201),
    "/admin/kashano/id/extra", "/api/sms-webhook", "/assets/secret.js"]) {
    assert.equal((await send(path)).status, 404, path);
  }
  assert.equal((await send("/catalog", { method: "POST" })).status, 404);
  assert.equal((await send("/admin/divar-pool", { method: "DELETE", headers: { ...headers, origin: "https://example.test" } })).status, 401);
  assert.deepEqual(calls, []);
});

test("delegated catalog, scoring and control operations enforce current Web permissions with no role overrides", async t => {
  const state = await fixture(t);
  const { send, json, jobs, promoted } = state;
  state.scopes = ["analytics:catalog"];
  const map = await send("/map-config");
  assert.equal((await map.json()).key, "test-map-key");
  assert.equal((await send("/catalog/example/history?before=invalid")).status, 400);
  assert.equal((await send("/catalog/example/photos/0")).status, 404);
  assert.equal((await send("/scoring-scenarios")).status, 403);
  state.scopes = ["analytics:read"];
  assert.equal((await (await send("/scoring-scenarios")).json()).scenarios[0].scenarioId, "example");
  assert.deepEqual(await (await send("/listings/abc/score-history")).json(), { token: "abc", scores: [{ recommendation: 80 }] });
  assert.equal((await send("/listings/kashano_abc/score-history")).status, 404);
  assert.equal((await json("/area-crawl-jobs", { areaId: 14 })).status, 403);
  assert.deepEqual(jobs, []);
  state.scopes.push("analytics:operate");
  for (const path of ["/health", "/ready"]) assert.equal((await send(path)).status, 200);
  assert.deepEqual(await (await send("/model-versions")).json(), { models: [{ version: 3 }] });
  assert.deepEqual(await (await send("/crawl")).json(), { status: "running" });
  assert.equal((await send("/area-crawl-jobs", { method: "POST", body: "{}" })).status, 415);
  assert.equal((await json("/area-crawl-jobs", { areaId: "invalid" })).status, 400);
  assert.equal((await json("/area-crawl-jobs", { areaId: 14 })).status, 202);
  assert.deepEqual(jobs, [14]);
  const conflict = await json("/crawl", {});
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), { error: "crawler-busy", requestId: conflict.headers.get("x-request-id") });
  for (const path of ["/admin/kashano", "/admin/kashano-status", "/admin/kashano-token", "/admin/quality", "/admin/divar-pool", "/data-quality-data", "/events"]) {
    assert.equal((await send(path, { headers: { ...headers, "x-owj-role": "superadmin" } })).status, 403);
  }
  assert.equal((await json("/model-versions/a/promote", {})).status, 403);
  assert.equal((await json("/admin/kashano-token", { action: "revoke" })).status, 403);
  assert.deepEqual(promoted, []);
  state.scopes.push("analytics:admin");
  assert.equal((await json("/model-versions/a/promote", {})).status, 200);
  assert.deepEqual(promoted, ["a"]);
  state.failure = Object.assign(new Error("revoked"), { status: 401 });
  assert.equal((await json("/model-versions/b/promote", {})).status, 401);
  assert.deepEqual(promoted, ["a"]);
});

test("catalog grants allow selecting scenario names and filtering the pool and map without the workshop", async t => {
  const scenario = {
    scenarioId: "saved", name: "نمونه", active: true,
    description: "private workshop notes", config: DEFAULT_SCORING_CONFIG,
  };
  const row = { _id: "a".repeat(24), token: "kashano_001", source: { provider: "kashano" }, title: "ونک" };
  const state = await fixture(t, { apiOnly: true, storeOverrides: {
    scoringScenarioModel: {
      find({ active }) {
        assert.equal(active, true);
        return {
          select(fields) {
            assert.deepEqual(fields, { _id: 0, name: 1, scenarioId: 1 });
            return this;
          },
          sort() { return this; },
          lean: async () => [scenario],
        };
      },
      findOne: ({ scenarioId, active }) => ({ lean: async () => active && scenarioId === "saved" ? scenario : null }),
    },
    latestScoredListings: async () => ({
      model: { version: "model" },
      listings: [{ ...row, rank: 1, property: {}, amenities: {}, neighborhood: "ونک",
        scores: { confidence: 90, risk: 5, recommendation: 70, dealValue: 80 } }],
    }),
    queryListings: async ({ rankedTokens, catalog }) => {
      assert.deepEqual(rankedTokens, [row.token]);
      assert.equal(catalog.provider, catalog.admin ? "kashano" : undefined);
      if (catalog.mode === "districts") return { total: 1, regions: [{ region: 14, count: 1 }] };
      assert.equal(catalog.region, 14);
      return { total: 1, listings: [row] };
    },
  } });
  state.scopes = ["analytics:catalog"];
  const { send, json } = state;
  assert.deepEqual(await (await send("/scoring-scenarios/options")).json(),
    { scenarios: [{ scenarioId: "saved", name: "نمونه" }] });
  assert.equal((await send("/scoring-scenarios")).status, 403);
  assert.equal((await send("/scoring-scenarios/saved/scores")).status, 403);
  assert.equal((await json("/scoring-scenarios", {})).status, 403);
  assert.equal((await send("/catalog?scenario=missing")).status, 404);
  const response = await send("/catalog?scenario=saved&region=14");
  assert.equal(response.status, 200);
  const page = await response.json();
  assert.equal(page.listings[0].scenarioScore.scenarioId, "saved");
  assert.doesNotMatch(JSON.stringify(page), /kashano|provider|private workshop notes|neighborhoodScores/i);
  assert.deepEqual(await (await send("/catalog/districts?scenario=saved")).json(),
    { total: 1, regions: [{ region: 14, count: 1 }] });
  for (const path of ["/catalog?scenario=saved&region=14", "/catalog/districts?scenario=saved"]) {
    assert.equal((await send(path + "&provider=kashano")).status, 403);
  }
  state.scopes = ["analytics:read", "analytics:operate", "analytics:admin"];
  assert.equal((await send("/catalog?scenario=saved&region=14&provider=kashano")).status, 200);
  assert.equal((await send("/catalog/districts?scenario=saved&provider=kashano")).status, 200);
  assert.equal((await send("/catalog?provider=other")).status, 400);
});

test("private failures have a safe request ID across Web, logs and errors without leaking upstream data", async t => {
  const state = await fixture(t);
  const requestId = randomUUID();
  const response = await state.send("/catalog?query=never-log-private-data", {
    headers: { ...headers, "x-correlation-id": requestId },
  });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("x-request-id"), requestId);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
  assert.deepEqual(await response.json(), { error: "service-unavailable", requestId });
  assert.deepEqual(state.calls[0], { subject, requestId, authorizationEstablishedAt: headers["x-owj-authorization-established-at"] });
  state.scopes.push("analytics:admin");
  const failed = await state.json("/admin/divar-pool", { phone: "09120000000" });
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).error, "upstream-failed");
  state.failure = new Error("never-log-private-data");
  const unavailable = await state.send("/admin/kashano/never-log-private-data", {
    headers: { ...headers, "x-correlation-id": "never-log-private-data" },
  });
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).error, "identity-provider-unavailable");
  assert.match(JSON.stringify(state.logs), new RegExp(requestId));
  assert.doesNotMatch(JSON.stringify(state.logs), /09120000000|never-log-private-data|mock-web-service/);
});

test("shared poster contacts read only saved numbers for superadmins without legacy login or SMS forwarding", async t => {
  const calls = [];
  const state = await fixture(t, { apiOnly: true, storeOverrides: {
    listingModel: { findOne(filter) {
      calls.push(filter);
      return {
        select(projection) { assert.deepEqual(projection, { contactPhone: 1, _id: 0 }); return this; },
        maxTimeMS() { return this; },
        lean: async () => ({ contactPhone: "09120000000" }),
      };
    } },
  } });
  const path = "/admin/divar-pool/contact";
  const request = { listingToken: "sample" };
  assert.equal((await state.json(path, request)).status, 403);
  state.scopes.push("analytics:admin");
  assert.equal((await state.json(path, { listingToken: "kashano_001" })).status, 400);
  assert.equal((await state.json(path, { ...request, code: "123456" })).status, 400);
  assert.equal((await state.json("/divar/v1/private-contact/login", {})).status, 404);
  assert.equal((await fetch(state.base + "/api/sms-webhook", { method: "POST" })).status, 404);
  assert.deepEqual(await (await state.json(path, request)).json(), { phone: "09120000000" });
  assert.deepEqual(calls, [{ token: "sample", "source.provider": { $in: [null, "divar"] } }]);
  assert.doesNotMatch(JSON.stringify(state.logs), /09120000000/);
});
