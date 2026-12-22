import assert from "node:assert/strict";
import test from "node:test";
import { createAnalyticsServer } from "../src/api/server.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";

const origin = "http://analytics.owj.localhost:18088";
const publicPanel = "http://owj.localhost:18088";
const subject = "507f1f77bcf86cd799439011";
const originalTime = new Date(Date.now() - 60_000);
const serviceToken = "synthetic-service-token";

async function setup(t, scopes = ["analytics:read"]) {
  const requests = [];
  let outage = false;
  const client = new WebIdentityClient({
    exchangeUrl: "http://web:3000/api/internal/v1/analytics/exchange",
    statusUrl: "http://web:3000/api/internal/v1/analytics/identity/status",
    serviceToken,
    fetchImpl: async (url, options) => {
      if (String(url).endsWith("/analytics/identity/status")) {
        return Response.json({ version: 1, subject, accountStatus: "active", scopes,
          sessionExpiresAt: new Date(Date.now() + 300_000).toISOString(), authorizationCheckedAt: new Date().toISOString(),
          authorizationCacheMaxAgeSeconds: 60 });
      }
      const body = JSON.parse(options.body);
      requests.push({ url, options, body });
      if (outage) throw new Error("connection failed");
      if (String(url).endsWith("/analytics/push")) {
        return Response.json({ version: 1, accountId: subject, configured: true, publicKey: "public", privateField: "omit" });
      }
      if (body.token === "forbidden") return Response.json({ error: "staff-required" }, { status: 403 });
      if (body.token === "missing") return Response.json({ error: { code: "listing-not-found" } }, { status: 404 });
      const tokens = body.tokens || [body.token];
      return Response.json({ version: 1, listings: tokens.map((token) => ({
        token, assignedToMe: true, assignees: [
          { name: "الف", isMe: true, _id: subject }, { name: "ب", isMe: false, privateField: "omit" },
        ], privateField: "omit",
      })) });
    },
  });
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, webAuthorizeUrl: publicPanel + "/api/v1/analytics/authorize",
    sessionSecret: "synthetic-test-secret-for-http-session", allowInsecureLocalCookie: true, client,
  });
  await adapter.repository.createSession({
    digest: adapter.digest("employee-session"), subject, scopes: ["analytics:read"], createdAt: originalTime,
    accountStatus: "active", authorizationCheckedAt: new Date(), authorizationCacheMaxAgeSeconds: 60,
    expiresAt: new Date(Date.now() + 300_000),
  });
  const server = createAnalyticsServer({
    config: { paths: {}, security: { operatorToken: "local-test-operator", webServiceToken: "web-market-read" } },
    identityAdapter: adapter, store: {}, analytics: {}, crawler: {}, logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = (action, body, headers = {}) => fetch(
    `http://127.0.0.1:${server.address().port}/listing-assignments/${action}`, {
      method: "POST", headers: { origin, "content-type": "application/json", cookie: "owj_analytics_session=employee-session", ...headers },
      body: JSON.stringify(body),
    },
  );
  const get = path => fetch(`http://127.0.0.1:${server.address().port}` + path, {
    headers: { cookie: "owj_analytics_session=employee-session" },
  });
  const push = (body, headers = {}) => fetch(`http://127.0.0.1:${server.address().port}/analytics-push`, {
    method: "POST", headers: { origin, "content-type": "application/json", cookie: "owj_analytics_session=employee-session", ...headers },
    body: JSON.stringify(body),
  });
  return { requests, request, get, push, setOutage: value => { outage = value; } };
}

test("market push binds settings to the current session and returns only the public key", async t => {
  const { push, requests, setOutage } = await setup(t);
  const body = { action: "settings", accountId: subject, subject: "other" };
  assert.equal((await push(body, { cookie: "" })).status, 401);
  assert.equal((await push(body, { origin: "https://unrelated.example" })).status, 403);
  assert.equal((await push({ ...body, accountId: "other" })).status, 400);
  assert.equal(requests.length, 0);
  const res = await push(body);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await res.json(), { accountId: subject, configured: true, publicKey: "public" });
  assert.equal(requests[0].url, "http://web:3000/api/internal/v1/analytics/push");
  assert.deepEqual(requests[0].body, { version: 1, subject, action: "settings", authorizationEstablishedAt: originalTime.toISOString() });
  setOutage(true);
  assert.equal((await push(body)).status, 503);
});

test("bridges self-assignments with the session identity and exposes only staff names and a panel link", async (t) => {
  const { request, requests } = await setup(t);
  const response = await request("assign", { token: "file-one", subject: "other", role: "admin", assignees: [] });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    version: 1, listings: [{ token: "file-one", assignedToMe: true, assignees: [
      { name: "الف", isMe: true }, { name: "ب", isMe: false },
    ] }], myListingsUrl: publicPanel + "/admin#Myproperties",
  });
  assert.equal(requests.length, 1);
  const [upstream] = requests;
  assert.equal(upstream.url, "http://web:3000/api/internal/v1/analytics/listing-assignments");
  assert.equal(upstream.options.redirect, "error");
  assert.equal(upstream.options.headers.authorization, `Bearer ${serviceToken}`);
  assert.equal(upstream.options.headers["x-owj-service"], "owj-analytics");
  assert.deepEqual(upstream.body, { version: 1, action: "assign", subject, token: "file-one", authorizationEstablishedAt: originalTime.toISOString() });
  assert.equal((await request("summary", { tokens: ["file-one", "file-one", "file-two"] })).status, 200);
  assert.deepEqual(requests[1].body.tokens, ["file-one", "file-two"]);
});

test("an assignment outage has a tracking ID and can be retried after recovery", async (t) => {
  const { request, requests, setOutage } = await setup(t);
  setOutage(true);
  const failed = await request("assign", { token: "file-one" });
  assert.equal(failed.status, 503);
  const body = await failed.json();
  assert.match(body.requestId, /^[A-Za-z0-9._:-]{1,128}$/);
  assert.equal(requests[0].options.headers["x-request-id"], body.requestId);
  setOutage(false);
  const recovered = await request("assign", { token: "file-one" });
  assert.equal(recovered.status, 200);
  assert.equal((await recovered.json()).listings[0].assignedToMe, true);
});

test("rosters and assignments require an individual same-origin Web session and bounded JSON", async (t) => {
  const { request, requests } = await setup(t);
  for (const action of ["summary", "assign"]) {
    const payload = action === "summary" ? { tokens: ["one"] } : { token: "one" };
    for (const auth of ["", "Bearer local-test-operator", "Bearer web-market-read"]) {
      assert.equal((await request(action, payload, { cookie: "", authorization: auth })).status, 401);
    }
    assert.equal((await request(action, payload, { origin: "http://another.localhost" })).status, 403);
    assert.equal((await request(action, payload, { origin: "" })).status, 403);
    assert.equal((await request(action, payload, { "content-type": "text/plain" })).status, 415);
  }
  for (const value of [null, { tokens: [] }, { tokens: [3] }, { tokens: Array(101).fill("one") }]) {
    assert.equal((await request("summary", value)).status, 400);
  }
  assert.equal((await request("assign", { token: "invalid/token" })).status, 400);
  assert.equal(requests.length, 0);
  assert.equal((await request("assign", { token: "forbidden" })).status, 403);
  assert.equal((await request("assign", { token: "missing" })).status, 404);
});

test("catalog-only sessions can assign and check their own files without staff names or analytics access", async t => {
  const { get, request } = await setup(t, ["analytics:catalog"]);
  for (const [action, input] of [["summary", { tokens: ["file"] }], ["assign", { token: "file" }]]) {
    const response = await request(action, input);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).listings, [{ token: "file", assignedToMe: true, assignees: [] }]);
  }
  assert.equal((await get("/dashboard")).status, 403);
  assert.equal((await get("/scoring-scenarios")).status, 403);
  assert.equal((await get("/crawl")).status, 403);
});
