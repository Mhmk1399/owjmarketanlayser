import test from "node:test";
import assert from "node:assert/strict";
import { createAnalyticsServer } from "../src/api/server.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { DivarAccount } from "../src/models/divarAccount.js";
import { tehranDay } from "../src/collector/divarPoolManager.js";

const origin = "https://analytics.example.test";
const phone = "09000000001";

async function setup(t, path = "/api/admin/divar-pool", store = {}) {
  const logged = [];
  const onboard = t.mock.fn(async () => {});
  let scopes = ["analytics:admin"];
  const identity = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, sessionSecret: "test-only-analytics-session-secret",
    client: { async status() {
      return { scopes, accountStatus: "active", sessionExpiresAt: new Date(Date.now() + 60000) };
    } },
  });
  await identity.repository.createSession({
    digest: identity.digest("demo"), subject: "synthetic", createdAt: new Date(),
    expiresAt: new Date(Date.now() + 60000),
  });
  const log = (...args) => logged.push(args);
  const server = createAnalyticsServer({
    identityAdapter: identity, onboardDivarAccount: onboard, store, analytics: {}, crawler: {},
    config: { paths: {}, security: { operatorToken: "test-operator" } },
    logger: { info: log, warn: log, error: log },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + path;
  function request(method = "GET", headers = {}, body) {
    return fetch(url, {
      method, body,
      headers: { origin, cookie: "owj_analytics_session=demo", "content-type": "application/json", ...headers },
    });
  }
  return { request, logged, onboard, role: value => { scopes = value; } };
}

test("Kashano catalog requires Web admin access and only serves read-only data", async t => {
  const store = {};
  const { request, role, logged } = await setup(t, "/api/admin/kashano", store);
  assert.equal((await request("GET", { cookie: "", authorization: "Bearer test-operator" })).status, 401);
  role(["analytics:read", "analytics:catalog"]);
  assert.equal((await request()).status, 403);
  role(["analytics:admin"]);
  assert.equal((await request("POST")).status, 405);
  const unavailable = await request();
  assert.equal(unavailable.status, 503);
  const { requestId } = await unavailable.json();
  assert.ok(requestId);
  assert.ok(logged.some(([event, , data]) => event === "kashano.catalog.failed" &&
    data.requestId === requestId && data.operation === "list" && data.reason === "mongo-not-connected"));
  store.mongo = { connection: { db: { collection(name) {
    assert.ok(["kashano_jobs", "kashano_state"].includes(name));
    return { aggregate: () => ({ toArray: async () => [{ rows: [], counts: [] }] }), findOne: async () => null };
  } } } };
  const response = await request();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).totals.all, 0);
});

test("Kashano query errors correlate with logs without disclosing Mongo errors", async t => {
  const db = { collection() {
    return {
      aggregate: () => ({ toArray: async () => {
        throw Object.assign(new Error("private Mongo error contents"), { name: "MongoServerError", code: 50 });
      } }),
      findOne: async () => null,
    };
  } };
  const { request, logged } = await setup(t, "/api/admin/kashano?status=all&q=&page=1&sort=latest&deal=&missing=",
    { mongo: { connection: { db } } });
  const response = await request();
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.ok(body.requestId);
  const warning = logged.find(([event]) => event === "kashano.catalog.failed");
  assert.deepEqual(warning[2], { requestId: body.requestId, operation: "list", reason: "mongo-timeout", code: 50 });
  assert.doesNotMatch(JSON.stringify({ body, logged }), /private Mongo error contents/);
});

test("Kashano details require a current Web admin session even for a known ID", async t => {
  const { request, role, logged } = await setup(t, "/api/admin/kashano/abc");
  assert.equal((await request("GET", { cookie: "" })).status, 401);
  assert.equal((await request("GET", { cookie: "", authorization: "Bearer test-operator" })).status, 401);
  role(["analytics:read", "analytics:catalog", "analytics:operate"]);
  assert.equal((await request()).status, 403);
  role(["analytics:admin"]);
  assert.equal((await request("POST")).status, 405);
  const unavailable = await request();
  assert.equal(unavailable.status, 503);
  const { requestId } = await unavailable.json();
  assert.ok(requestId);
  assert.ok(logged.some(([event, , data]) => event === "kashano.catalog.failed" &&
    data.requestId === requestId && data.operation === "detail"));
  role([]);
  assert.equal((await request()).status, 403);
});

test("only current Web superadmins can read or remove numbers", async t => {
  const { request, role } = await setup(t);
  const read = t.mock.method(DivarAccount, "find", () => { throw Error("unexpected query"); });
  const remove = t.mock.method(DivarAccount, "updateOne", () => { throw Error("unexpected deletion"); });
  assert.equal((await request("GET", { cookie: "", authorization: "Bearer test-operator" })).status, 401);
  role(["analytics:read", "analytics:operate"]);
  assert.equal((await request()).status, 403);
  assert.equal((await request("POST", {}, JSON.stringify({ phone }))).status, 403);
  assert.equal((await request("DELETE", {}, JSON.stringify({ phone }))).status, 403);
  assert.equal(read.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
});

test("number status returns only dashboard fields and handles an empty collection", async t => {
  const { request, role } = await setup(t);
  let rows = [{ phone, status: "active", quotaDay: tehranDay(new Date()), dailyLimit: 12, dailyLookups: 3, totalLookups: 9, token: "hidden" }];
  let fields;
  t.mock.method(DivarAccount, "find", () => ({
    select(value) { fields = value; return this; },
    sort() { return this; }, async lean() { return rows; },
  }));
  const res = await request();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), {
    ok: true, accounts: [{ phone, status: "active", dailyLimit: 9, dailyLookups: 3,
      totalLookups: 9, lastUsedAt: null, lastVerifiedAt: null }],
    stats: { total: 1, active: 1, dailyLookups: 3, dailyLimit: 9, remaining: 6 },
  });
  assert.doesNotMatch(fields, /token|preAuthSessionId|sessionId/);
  rows = [];
  assert.deepEqual(await (await request()).json(), {
    ok: true, accounts: [], stats: { total: 0, active: 0, dailyLookups: 0, dailyLimit: 9, remaining: 0 },
  });
  role(["analytics:read"]);
  assert.equal((await request()).status, 403);
});

test("removal requires same origin and a single valid number, keeping it out of logs", async t => {
  const { request, logged } = await setup(t);
  const remove = t.mock.method(DivarAccount, "updateOne", async () => ({ matchedCount: 1 }));
  const body = JSON.stringify({ phone });
  assert.equal((await request("DELETE", { origin: "https://other.invalid" }, body)).status, 403);
  assert.equal((await request("DELETE", { "content-type": "text/plain" }, body)).status, 415);
  assert.equal((await request("DELETE", {}, '{"phone":{}}')).status, 400);
  assert.equal((await request("DELETE", {}, "bad-json")).status, 400);
  assert.equal((await request("DELETE", {}, "x".repeat(1025))).status, 413);
  assert.equal((await request("PUT", {}, body)).status, 405);
  assert.equal(remove.mock.callCount(), 0);
  assert.deepEqual(await (await request("DELETE", {}, body)).json(), { ok: true });
  const [filter, change] = remove.mock.calls[0].arguments;
  assert.equal(filter.phone, phone);
  assert.equal(change.$set.status, "removed");
  assert.ok(change.$unset.token && change.$unset.pendingAuth);
  assert.ok(!change.$unset.dailyLookups);
  assert.ok(!JSON.stringify(logged).includes(phone));
});

test("database failure is sanitized", async t => {
  const { request, logged } = await setup(t);
  t.mock.method(DivarAccount, "find", () => { throw Error("sensitive test value"); });
  const res = await request();
  assert.equal(res.status, 503);
  assert.doesNotMatch(await res.text() + JSON.stringify(logged), /sensitive test value/);
});

test("number registration only initiates verification for a valid phone", async t => {
  const { request, logged, onboard } = await setup(t);
  const body = JSON.stringify({ phone });
  assert.equal((await request("POST", { origin: "https://other.invalid" }, body)).status, 403);
  for (const invalid of [{ phone: "123" }, { phone, status: "active" }, { phone: [phone] }, null]) {
    assert.equal((await request("POST", {}, JSON.stringify(invalid))).status, 400);
  }
  assert.equal(onboard.mock.callCount(), 0);
  const res = await request("POST", {}, body);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, status: "pending_verification" });
  assert.equal(onboard.mock.callCount(), 1);
  assert.equal(onboard.mock.calls[0].arguments[0], phone);
  assert.ok(!JSON.stringify(logged).includes(phone));
});
