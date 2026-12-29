import { createDecipheriv, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { createAnalyticsServer } from "../src/api/server.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";

const origin = "https://analytics.example.test";
const path = "/divar/v1/connection";
const token = "public-listing";
const accessToken = "opaque-synthetic-access-token";

async function setup(t, { tokenKey, enabled = true, userStatus = 200, scope = "USER_ID", scopes = ["analytics:read", "analytics:admin"] } = {}) {
  let time = Date.now();
  const calls = [];
  const logs = [];
  const identity = new AnalyticsIdentityAdapter({ enabled: true, dashboardOrigin: origin,
    sessionSecret: "mock-identity-secret-for-testing-only",
    client: { async status() {
      return { scopes, accountStatus: "active", authorizationCheckedAt: new Date(),
        authorizationCacheMaxAgeSeconds: 30, sessionExpiresAt: new Date(Date.now() + 3_600_000) };
    } },
  });
  for (const [name, subject] of [["alice", "507f1f77bcf86cd799439011"], ["bob", "507f1f77bcf86cd799439012"], ["new-alice", "507f1f77bcf86cd799439011"]]) {
    await identity.repository.createSession({ digest: identity.digest(name), subject, createdAt: new Date(),
      expiresAt: new Date(Date.now() + 3_600_000) });
  }
  const server = createAnalyticsServer({ identityAdapter: identity,
    config: { paths: {}, security: { webServiceToken: "synthetic-service" },
      divar: { enabled, tokenKey, clientId: "test-app", clientSecret: "synthetic-client-secret", apiKey: "synthetic-api-key" } },
    store: { getListing: value => value === token ? { token, url: `https://divar.ir/v/${token}` } : null },
    analytics: {}, crawler: {}, logger: Object.fromEntries(["info", "warn", "error"].map(key => [key, (...args) => logs.push(args)])),
    divarOptions: { now: () => time, async fetchImpl(url, options) {
      calls.push({ url, options });
      if (url === "https://oauth.divar.ir/oauth2/token") {
        return Response.json({ access_token: accessToken, token_type: "bearer", scope, expires_in: 60 });
      }
      assert.equal(url, "https://open-api.divar.ir/v1/open-platform/users");
      return Response.json({ user_id: "synthetic-user-id" }, { status: userStatus });
    } },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  function request(route, { method = "GET", user = "alice", body, requestOrigin = origin } = {}) {
    return fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method, redirect: "manual",
      headers: { ...(user ? { cookie: `owj_analytics_session=${user}` } : { authorization: "Bearer synthetic-service" }),
        origin: requestOrigin, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }
  async function begin(user) {
    const response = await request(path, { method: "POST", user, body: { listingToken: token } });
    assert.equal(response.status, 200);
    return new URL((await response.json()).authorizeUrl);
  }
  const callback = (url, query, user) => request(`/divar/v1/callback?${new URLSearchParams({ state: url.searchParams.get("state"), ...query })}`, { user });
  return { request, begin, callback, calls, logs, identity, advance: ms => { time += ms; } };
}

test("Kenar connects from the listing and isolates callbacks, status and disconnect by Analytics session", async t => {
  const { request, begin, callback, calls, logs, identity, advance } = await setup(t);
  const auth = await begin();
  assert.equal(auth.origin + auth.pathname, "https://oauth.divar.ir/oauth2/auth");
  assert.equal(auth.searchParams.get("redirect_uri"), `${origin}/divar/v1/callback`);
  assert.equal(auth.searchParams.get("scope"), "USER_ID");
  for (const user of ["bob", "new-alice"]) assert.equal((await callback(auth, { code: "synthetic-code" }, user)).status, 400);
  assert.equal(calls.length, 0);
  const completed = await callback(auth, { code: "synthetic-code" });
  assert.equal(completed.status, 303);
  assert.equal(completed.headers.get("location"), `/listing/${token}?divar=connected`);
  assert.equal(completed.headers.get("referrer-policy"), "no-referrer");
  assert.equal(completed.headers.get("cache-control"), "no-store");
  assert.equal((await callback(auth, { code: "synthetic-code" })).status, 400);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].options.body.get("grant_type"), "authorization_code");
  assert.equal(calls[0].options.body.get("client_secret"), "synthetic-client-secret");
  assert.equal(calls[1].options.headers.authorization, `Bearer ${accessToken}`);
  assert.equal(calls[1].options.headers["x-api-key"], "synthetic-api-key");
  const connected = await (await request(path)).json();
  assert.equal(connected.status, "connected");
  assert.deepEqual(Object.keys(connected), ["status", "expiresAt"]);
  assert.deepEqual(await (await request(path, { user: "bob" })).json(), { status: "disconnected" });
  assert.deepEqual(await (await request(path, { method: "DELETE", user: "bob" })).json(), { status: "disconnected" });
  assert.equal((await (await request(path)).json()).status, "connected");
  advance(61_000);
  assert.deepEqual(await (await request(path)).json(), { status: "expired" });
  const reconnect = await begin();
  assert.equal((await callback(reconnect, { code: "reconnect" })).status, 303);
  assert.deepEqual(await (await request(path, { method: "DELETE" })).json(), { status: "disconnected" });
  const stored = JSON.stringify(await identity.repository.getSession(identity.digest("alice")));
  assert.doesNotMatch(stored + JSON.stringify(logs), /synthetic-code|synthetic-client-secret|opaque-synthetic-access-token|synthetic-user-id/);
});

test("cancellation, stale state, expired sessions and invalid listing input make no provider request", async t => {
  const { request, begin, callback, calls, identity, advance } = await setup(t);
  assert.equal((await request(path, { user: null })).status, 401);
  assert.equal((await request(path, { method: "POST", requestOrigin: "https://other.example.test", body: { listingToken: token } })).status, 403);
  assert.equal((await request(path, { method: "POST", body: { listingToken: "../other" } })).status, 400);
  assert.equal((await request(path, { method: "POST", body: { listingToken: "missing" } })).status, 404);
  for (const query of [{}, { error: "access_denied" }]) {
    const cancelled = await callback(await begin(), query);
    assert.equal(cancelled.headers.get("location"), `/listing/${token}?divar=cancelled`);
  }
  const stale = await begin();
  advance(301_000);
  assert.equal((await callback(stale, { code: "too-late" })).headers.get("location"), `/listing/${token}?divar=authorization-expired`);
  const pending = await begin();
  await identity.repository.updateSession(identity.digest("alice"), { expiresAt: new Date(0) });
  assert.equal((await callback(pending, { code: "expired-session" })).status, 401);
  assert.equal((await request(path)).status, 401);
  assert.deepEqual(calls, []);
});

test("permission denial and service interruptions return to the same listing with fixed outcome codes", async t => {
  for (const [status, result] of [[403, "permission-denied"], [503, "temporary-failure"]]) {
    const { request, begin, callback } = await setup(t, { userStatus: status });
    assert.equal((await callback(await begin(), { code: "synthetic-code" })).headers.get("location"), `/listing/${token}?divar=${result}`);
    assert.deepEqual(await (await request(path)).json(), { status: "disconnected" });
  }
});

test("Divar is disabled by default and the disabled status makes no provider request", async t => {
  const { request, calls } = await setup(t, { enabled: false });
  assert.deepEqual(await (await request(path)).json(), { status: "unavailable" });
  assert.equal((await request(path, { method: "POST", body: { listingToken: token } })).status, 503);
  assert.deepEqual(calls, []);
});

test("encrypted access tokens are bound to one session and cleared on disconnect and revocation", async t => {
  const key = randomBytes(32);
  const { begin, callback, identity, request, logs } = await setup(t, { tokenKey: key.toString("base64") });
  const session = () => identity.repository.getSession(identity.digest("alice"));
  await callback(await begin(), { code: "synthetic-code" });
  const stored = await session();
  const bytes = Buffer.from(stored.divarEncryptedToken, "base64");
  function open(user) {
    const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from(identity.digest(user)));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString();
  }
  assert.equal(open("alice"), accessToken);
  assert.throws(() => open("bob"));
  assert.throws(() => open("new-alice"));
  assert.doesNotMatch(JSON.stringify([stored, logs]), /opaque-synthetic-access-token/);
  assert.deepEqual(Object.keys(await (await request(path)).json()), ["status", "expiresAt"]);
  await request(path, { method: "DELETE" });
  assert.equal((await session()).divarEncryptedToken, null);
  await callback(await begin(), { code: "new-code" });
  assert.notEqual((await session()).divarEncryptedToken, stored.divarEncryptedToken);
  await identity.repository.revokeSession(identity.digest("alice"), new Date());
  assert.equal((await session()).divarEncryptedToken, null);
});

test("sign-in budget is shared across sessions of one consultant and recovers after a minute", async t => {
  const { begin, request, advance, calls } = await setup(t);
  await Promise.all(Array.from({ length: 5 }, () => begin()));
  const blocked = await request(path, { method: "POST", body: { listingToken: token }, user: "new-alice" });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "60");
  await begin("bob");
  assert.equal((await request(path, { method: "DELETE" })).status, 200);
  advance(60_000);
  await begin("new-alice");
  assert.equal(calls.length, 0);
});


test("source connection cannot be started for a listing by non-superadmins", async t => {
  const { request, calls } = await setup(t, { scopes: ["analytics:read", "analytics:operate"] });
  const result = await request(path, { method: "POST", body: { listingToken: token } });
  assert.equal(result.status, 403);
  assert.deepEqual(calls, []);
});
