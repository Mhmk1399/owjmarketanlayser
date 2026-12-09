import test from "node:test";
import assert from "node:assert/strict";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";
import { authorizeAnalyticsRequestWithIdentity } from "../src/security/authorization.js";

const origin = "http://analytics.owj.localhost:18088";
const redirectUri = `${origin}/auth/callback`;
const identity = () => ({
  subject: "507f1f77bcf86cd799439011",
  scopes: ["analytics:read", "analytics:operate"],
  accountStatus: "active",
  sessionExpiresAt: new Date(Date.now() + 3_600_000),
  authorizationCheckedAt: new Date(),
  authorizationCacheMaxAgeSeconds: 60,
});

function responseHeaders() {
  const headers = new Map();
  return { headers, setHeader(name, value) { headers.set(name.toLowerCase(), value); } };
}

function cookieFrom(value, name) {
  const rows = Array.isArray(value) ? value : [value];
  return rows.find((row) => row.startsWith(`${name}=`))?.split(";")[0];
}

test("Analytics identity state is bound, single-use, and exchanged into an opaque session", async () => {
  let exchanges = 0;
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, webAuthorizeUrl: "http://owj.localhost:18088/api/v1/analytics/authorize",
    allowedRedirectUris: [redirectUri], sessionSecret: "session-secret-000000000000000000000",
    allowInsecureLocalCookie: true,
    client: {
      configured: true,
      async exchange(value) {
        exchanges += 1;
        assert.equal(value.redirectUri, redirectUri);
        assert.equal(value.codeVerifier.length, 43);
        return identity();
      },
      async status() { return identity(); },
    },
  });
  const beginResponse = responseHeaders();
  const pending = await adapter.begin(beginResponse, redirectUri);
  assert.equal(pending.authenticated, false);
  const stateCookie = cookieFrom(beginResponse.headers.get("set-cookie"), "owj_analytics_auth_state");
  const exchangeResponse = responseHeaders();
  const request = { headers: { origin, cookie: stateCookie } };
  const body = { code: "one-time-code", codeVerifier: "v".repeat(43), state: pending.state, redirectUri };
  const session = await adapter.exchange(request, exchangeResponse, body, "request-one");
  assert.equal(session.authenticated, true);
  assert.deepEqual(session.scopes, ["analytics:read", "analytics:operate"]);
  assert.equal(exchanges, 1);
  const sessionCookie = cookieFrom(exchangeResponse.headers.get("set-cookie"), "owj_analytics_session");
  assert.ok(sessionCookie);
  assert.doesNotMatch(sessionCookie, /507f1f77/);
  await assert.rejects(() => adapter.exchange(request, responseHeaders(), body, "request-two"),
    (error) => error.code === "invalid-authentication-state");

  const authenticated = await adapter.authenticate({ headers: { cookie: sessionCookie } }, { requiredScope: "analytics:read" });
  assert.equal(authenticated.ok, true);
  const forbidden = await adapter.authenticate({ headers: { cookie: sessionCookie } }, { requiredScope: "analytics:admin" });
  assert.equal(forbidden.status, 403);
});

test("sensitive authorization forces current Web status and fails closed", async () => {
  let statusChecks = 0;
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, webAuthorizeUrl: "http://web/authorize",
    allowedRedirectUris: [redirectUri], sessionSecret: "another-session-secret-000000000000000",
    allowInsecureLocalCookie: true,
    client: { configured: true, async exchange() { return identity(); }, async status() { statusChecks += 1; return identity(); } },
  });
  const beginResponse = responseHeaders();
  const pending = await adapter.begin(beginResponse, redirectUri);
  const exchangeResponse = responseHeaders();
  await adapter.exchange({ headers: { origin, cookie: cookieFrom(beginResponse.headers.get("set-cookie"), "owj_analytics_auth_state") } },
    exchangeResponse, { code: "code", codeVerifier: "x".repeat(43), state: pending.state, redirectUri }, "request");
  const request = { method: "POST", headers: { cookie: cookieFrom(exchangeResponse.headers.get("set-cookie"), "owj_analytics_session") } };
  const result = await authorizeAnalyticsRequestWithIdentity(request, "/crawl", { legacyHumanTokensEnabled: false }, adapter, "fresh");
  assert.equal(result.ok, true);
  assert.equal(statusChecks, 1);
});

test("revalidation keeps the original session time so revoked sessions cannot be revived", async () => {
  const started = new Date(Date.now() - 20 * 60_000);
  const lastChecked = new Date(Date.now() - 2 * 60_000);
  const revoked = new Date(Date.now() - 10 * 60_000);
  let observed;
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, allowedRedirectUris: [redirectUri],
    sessionSecret: "another-session-secret-000000000000000", allowInsecureLocalCookie: true,
    client: { configured: true, async status({ authorizationEstablishedAt }) {
      observed = new Date(authorizationEstablishedAt);
      if (observed <= revoked) throw Object.assign(new Error("revoked"), { status: 401, code: "TOKEN_REVOKED" });
      return identity();
    } },
  });
  await adapter.repository.createSession({ digest: adapter.digest("test-session"), subject: identity().subject,
    scopes: ["analytics:read"], authorizationCheckedAt: lastChecked, authorizationCacheMaxAgeSeconds: 60,
    createdAt: started, expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
  const result = await adapter.authenticate({ headers: { cookie: "owj_analytics_session=test-session" } }, { forceFresh: true });
  assert.equal(observed.toISOString(), started.toISOString());
  assert.equal(result.ok, false);
  assert.equal(result.status, 401);
  assert.ok((await adapter.repository.getSession(adapter.digest("test-session"))).revokedAt);
});

test("a recently cached session is denied as soon as Web disables the account", async () => {
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, allowedRedirectUris: [redirectUri],
    sessionSecret: "another-session-secret-000000000000000", allowInsecureLocalCookie: true,
    client: { configured: true, async status() {
      throw Object.assign(new Error("disabled"), { status: 403, code: "ACCOUNT_DISABLED" });
    } },
  });
  const started = new Date(Date.now() - 10_000);
  await adapter.repository.createSession({ digest: adapter.digest("disabled-session"), subject: identity().subject,
    scopes: ["analytics:read"], authorizationCheckedAt: new Date(), authorizationCacheMaxAgeSeconds: 60,
    createdAt: started, expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
  const result = await adapter.authenticate({ headers: { cookie: "owj_analytics_session=disabled-session" } });
  assert.equal(result.ok, false);
  assert.equal(result.status, 403);
  assert.ok((await adapter.repository.getSession(adapter.digest("disabled-session"))).revokedAt);
});

test("a transient Web outage denies access without permanently revoking the Analytics session", async () => {
  let available = false;
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, allowedRedirectUris: [redirectUri],
    sessionSecret: "another-session-secret-000000000000000", allowInsecureLocalCookie: true,
    client: { configured: true, async status() {
      if (!available) throw Object.assign(new Error("unavailable"), { status: 503, code: "unavailable" });
      return identity();
    } },
  });
  await adapter.repository.createSession({ digest: adapter.digest("outage-session"), subject: identity().subject,
    scopes: ["analytics:read"], authorizationCheckedAt: new Date(Date.now() - 120_000), authorizationCacheMaxAgeSeconds: 60,
    createdAt: new Date(Date.now() - 180_000), expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
  const request = { headers: { cookie: "owj_analytics_session=outage-session" } };
  assert.equal((await adapter.authenticate(request, { forceFresh: true })).status, 503);
  assert.equal((await adapter.repository.getSession(adapter.digest("outage-session"))).revokedAt, null);
  available = true;
  assert.equal((await adapter.authenticate(request, { forceFresh: true })).ok, true);
});

test("Web identity client sends only the bounded service contract", async () => {
  let captured;
  const client = new WebIdentityClient({
    exchangeUrl: "http://web/exchange", statusUrl: "http://web/status", serviceToken: "secret",
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) };
      return { ok: true, async json() { return { version: 1, ...identity(),
        sessionExpiresAt: identity().sessionExpiresAt.toISOString(), authorizationCheckedAt: new Date().toISOString() }; } };
    },
  });
  await client.exchange({ code: "code", codeVerifier: "v".repeat(43), redirectUri, state: "state", requestId: "request" });
  assert.equal(captured.url, "http://web/exchange");
  assert.equal(captured.options.headers["x-owj-service"], "owj-analytics");
  assert.deepEqual(Object.keys(captured.body).sort(), ["code", "codeVerifier", "redirectUri", "state", "version"]);
});

test("keeps the Web-issued authorization time across subsequent refreshes", async () => {
  const established = new Date(Date.now() - 40_000);
  const checked = new Date();
  let observed = [];
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, allowedRedirectUris: [redirectUri],
    sessionSecret: "another-session-secret-000000000000000", allowInsecureLocalCookie: true,
    client: { configured: true, async status(input) { observed.push(input.authorizationEstablishedAt); return identity(); } },
  });
  await adapter.repository.createSession({ digest: adapter.digest("fresh-session"), subject: identity().subject,
    scopes: ["analytics:read"], authorizationEstablishedAt: established, authorizationCheckedAt: checked,
    authorizationCacheMaxAgeSeconds: 60, createdAt: checked, expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
  const request = { headers: { cookie: "owj_analytics_session=fresh-session" } };
  assert.equal((await adapter.authenticate(request, { forceFresh: true })).ok, true);
  assert.equal((await adapter.authenticate(request, { forceFresh: true })).ok, true);
  assert.deepEqual(observed, [established.toISOString(), established.toISOString()]);
});

test("a slow successful refresh cannot resurrect a concurrently revoked session", async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let entered;
  const waiting = new Promise((resolve) => { entered = resolve; });
  let calls = 0;
  const adapter = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, allowedRedirectUris: [redirectUri],
    sessionSecret: "another-session-secret-000000000000000", allowInsecureLocalCookie: true,
    client: { configured: true, async status() {
      calls += 1;
      if (calls === 1) { entered(); await gate; return identity(); }
      throw Object.assign(new Error("revoked"), { status: 401, code: "TOKEN_REVOKED" });
    } },
  });
  await adapter.repository.createSession({ digest: adapter.digest("race-session"), subject: identity().subject,
    scopes: ["analytics:read"], authorizationCheckedAt: new Date(), authorizationCacheMaxAgeSeconds: 60,
    createdAt: new Date(Date.now() - 60_000), expiresAt: new Date(Date.now() + 60_000), revokedAt: null });
  const request = { headers: { cookie: "owj_analytics_session=race-session" } };
  const slow = adapter.authenticate(request, { forceFresh: true });
  await waiting;
  assert.equal((await adapter.authenticate(request, { forceFresh: true })).status, 401);
  release();
  assert.equal((await slow).ok, false);
  assert.ok((await adapter.repository.getSession(adapter.digest("race-session"))).revokedAt);
});

