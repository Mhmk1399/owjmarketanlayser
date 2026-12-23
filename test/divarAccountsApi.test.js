import test from "node:test";
import assert from "node:assert/strict";
import { createAnalyticsServer } from "../src/api/server.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { DivarAccount } from "../src/models/divarAccount.js";

const origin = "https://analytics.example.test";
const phone = "09000000001";

async function setup(t) {
  const logged = [];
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
    identityAdapter: identity, store: {}, analytics: {}, crawler: {},
    config: { paths: {}, security: { operatorToken: "test-operator" } },
    logger: { info: log, warn: log, error: log },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + "/api/admin/divar-pool";
  function request(method = "GET", headers = {}, body) {
    return fetch(url, {
      method, body,
      headers: { origin, cookie: "owj_analytics_session=demo", "content-type": "application/json", ...headers },
    });
  }
  return { request, logged, role: value => { scopes = value; } };
}

test("only current Web superadmins can read or remove numbers", async t => {
  const { request, role } = await setup(t);
  const read = t.mock.method(DivarAccount, "find", () => { throw Error("unexpected query"); });
  const remove = t.mock.method(DivarAccount, "deleteOne", () => { throw Error("unexpected deletion"); });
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
  let rows = [{ phone, status: "active", dailyLimit: 12, dailyLookups: 3, totalLookups: 9 }];
  let fields;
  t.mock.method(DivarAccount, "find", () => ({
    select(value) { fields = value; return this; },
    sort() { return this; }, async lean() { return rows; },
  }));
  const res = await request();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), {
    ok: true, accounts: rows, stats: { total: 1, active: 1, dailyLookups: 3, capacity: 12 },
  });
  assert.equal(fields, "phone status dailyLookups dailyLimit totalLookups lastUsedAt -_id");
  rows = [];
  assert.deepEqual(await (await request()).json(), {
    ok: true, accounts: [], stats: { total: 0, active: 0, dailyLookups: 0, capacity: 0 },
  });
  role(["analytics:read"]);
  assert.equal((await request()).status, 403);
});

test("removal requires same origin and a single valid number, keeping it out of logs", async t => {
  const { request, logged } = await setup(t);
  const remove = t.mock.method(DivarAccount, "deleteOne", async () => ({ deletedCount: 1 }));
  const body = JSON.stringify({ phone });
  assert.equal((await request("DELETE", { origin: "https://other.invalid" }, body)).status, 403);
  assert.equal((await request("DELETE", { "content-type": "text/plain" }, body)).status, 415);
  assert.equal((await request("DELETE", {}, '{"phone":{}}')).status, 400);
  assert.equal((await request("DELETE", {}, "bad-json")).status, 400);
  assert.equal((await request("DELETE", {}, "x".repeat(1025))).status, 413);
  assert.equal((await request("PUT", {}, body)).status, 405);
  assert.equal(remove.mock.callCount(), 0);
  assert.deepEqual(await (await request("DELETE", {}, body)).json(), { ok: true });
  assert.deepEqual(remove.mock.calls[0].arguments, [{ phone }]);
  assert.ok(!JSON.stringify(logged).includes(phone));
});

test("database failure is sanitized", async t => {
  const { request, logged } = await setup(t);
  t.mock.method(DivarAccount, "find", () => { throw Error("sensitive test value"); });
  const res = await request();
  assert.equal(res.status, 503);
  assert.doesNotMatch(await res.text() + JSON.stringify(logged), /sensitive test value/);
});

test("number registration accepts only a phone and never overwrites an existing record", async t => {
  const { request, logged } = await setup(t);
  const write = t.mock.method(DivarAccount, "updateOne", async () => ({ upsertedCount: 1 }));
  const body = JSON.stringify({ phone });
  assert.equal((await request("POST", { origin: "https://other.invalid" }, body)).status, 403);
  for (const invalid of [{ phone: "123" }, { phone, status: "active" }, { phone: [phone] }, null]) {
    assert.equal((await request("POST", {}, JSON.stringify(invalid))).status, 400);
  }
  assert.equal(write.mock.callCount(), 0);
  const res = await request("POST", {}, body);
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { ok: true, status: "unverified" });
  const [filter, change, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, { phone });
  assert.deepEqual(Object.keys(change), ["$setOnInsert"]);
  assert.equal(change.$setOnInsert.status, "unverified");
  assert.equal(options.upsert, true);
  write.mock.mockImplementation(async () => ({ upsertedCount: 0 }));
  assert.equal((await request("POST", {}, body)).status, 409);
  assert.ok(!JSON.stringify(logged).includes(phone));
});
