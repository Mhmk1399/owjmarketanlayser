import assert from "node:assert/strict";
import test from "node:test";
import { authorizeMarketDelegation } from "../src/security/marketDelegation.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";

const pathname = "/internal/v1/market/catalog";
const security = { webServiceToken: "fixture-service-token", operatorToken: "fixture-human-token" };
const subject = "ab".repeat(12);
const authorizationEstablishedAt = "2024-01-02T03:04:05.000Z";
const requestId = "fixture-request";
const headers = {
  authorization: "Bearer " + security.webServiceToken,
  "x-owj-service": "owj-web",
  "x-owj-subject": subject,
  "x-owj-authorization-established-at": authorizationEstablishedAt,
};
const active = {
  subject, accountStatus: "active", scopes: ["analytics:read"],
  sessionExpiresAt: new Date(Date.now() + 300_000), authorizationCheckedAt: new Date(),
};

function authorize(identity, requiredScope = "analytics:catalog", override = {}, path = pathname) {
  const request = { method: "GET", headers: { ...headers, ...override } };
  return authorizeMarketDelegation(request, path, security, identity, requestId, requiredScope);
}

test("market delegation requires the Web credential and a valid session reference before checking identity", async () => {
  let calls = 0;
  const identity = { client: { async status() { calls++; return active; } } };
  for (const override of [
    { authorization: undefined, cookie: "owj_analytics_session=fixture", "x-owj-role": "superadmin" },
    { authorization: "Bearer " + security.operatorToken },
    { authorization: "Bearer wrong" },
    { "x-owj-service": undefined }, { "x-owj-service": "owj-analytics" },
    { "x-owj-subject": undefined }, { "x-owj-subject": subject.toUpperCase() },
    { "x-owj-subject": subject + "," + subject },
    ...[undefined, "yesterday", "2024-02-31T00:00:00.000Z", "1970-01-01T00:00:00Z",
      new Date(Date.now() + 3600000).toISOString()].map(value => ({ "x-owj-authorization-established-at": value })),
  ]) {
    assert.equal((await authorize(identity, "analytics:catalog", override)).status, 401);
  }
  for (const path of ["/listings", "/api/catalog", "/dashboard"]) {
    assert.equal((await authorize(identity, "analytics:read", {}, path)).ok, false);
  }
  assert.equal((await authorize(identity, "unknown")).status, 403);
  assert.equal((await authorizeMarketDelegation({ method: "GET", headers }, pathname, {}, identity,
    requestId, "analytics:read")).status, 503);
  assert.equal(calls, 0);
});

test("delegated grants are rechecked every time using the original Web timestamp and subject", async () => {
  const calls = [];
  let response = { ...active, scopes: ["analytics:read", "analytics:operate", "analytics:admin"] };
  const client = new WebIdentityClient({
    exchangeUrl: "https://web.test/exchange", statusUrl: "https://web.test/status", serviceToken: "outbound-fixture",
    fetchImpl: async (url, options) => {
      calls.push({ url, headers: options.headers, body: JSON.parse(options.body) });
      return Response.json({ version: 1, ...response });
    },
  });
  const identity = { client };
  const result = await authorize(identity, "analytics:admin");
  assert.equal(result.ok, true);
  assert.equal(result.principal, subject);
  assert.equal(result.classification.audience, "service");
  assert.equal(result.classification.requiredScope, "analytics:admin");
  assert.equal(result.authorizationEstablishedAt, authorizationEstablishedAt);
  assert.deepEqual(result.scopes, response.scopes);
  response = active;
  assert.equal((await authorize(identity, "analytics:admin", {
    "x-owj-role": "superadmin", "x-owj-scopes": "analytics:admin",
  })).status, 403);
  response = { ...active, sessionExpiresAt: new Date(0) };
  assert.equal((await authorize(identity)).ok, false);
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(call.url, "https://web.test/status");
    assert.equal(call.headers["x-request-id"], requestId);
    assert.equal(call.headers.authorization, "Bearer outbound-fixture");
    assert.deepEqual(call.body, { version: 1, subject, authorizationEstablishedAt });
  }
});

test("a delegated reader can browse the catalog while catalog-only and operator scopes stay limited", async () => {
  const identity = scopes => ({ client: { status: async () => ({ ...active, scopes }) } });
  const personal = identity(["analytics:catalog"]);
  const reader = identity(["analytics:read"]);
  const operator = identity(["analytics:read", "analytics:operate"]);
  for (const actor of [personal, reader, operator]) assert.equal((await authorize(actor)).ok, true);
  assert.equal((await authorize(personal, "analytics:read")).status, 403);
  assert.equal((await authorize(reader, "analytics:operate")).status, 403);
  assert.equal((await authorize(operator, "analytics:operate")).ok, true);
  assert.equal((await authorize(operator, "analytics:admin")).status, 403);
});

test("inactive accounts, identity mismatches and invalid scope combinations fail closed", async () => {
  for (const override of [
    { accountStatus: "inactive" }, { subject: "bb".repeat(12) },
    ...[null, [], "analytics:read", ["analytics:admin"], ["analytics:read", "analytics:catalog"],
      ["analytics:read", "invalid"]].map(scopes => ({ scopes })),
  ]) {
    const result = await authorize({ client: { status: async () => ({ ...active, ...override }) } });
    assert.equal(result.status, 403);
    assert.equal(result.principal, undefined);
  }
});

test("revocations and identity failures return sanitized errors without session or bearer fallback", async () => {
  const deleted = new WebIdentityClient({
    exchangeUrl: "https://web.test/exchange", statusUrl: "https://web.test/status", serviceToken: "test-only",
    fetchImpl: async () => Response.json({ error: "IDENTITY_NOT_FOUND" }, { status: 404 }),
  });
  assert.equal((await authorize({ client: deleted })).status, 403);
  for (const [status, expected] of [[401, 401], [403, 403], [404, 403], [502, 503], [undefined, 503]]) {
    const identity = { client: { async status() {
      throw Object.assign(new Error("sensitive"), { code: "sensitive", status });
    } } };
    const result = await authorize(identity);
    assert.equal(result.ok, false);
    assert.equal(result.status, expected);
    assert.doesNotMatch(JSON.stringify(result), /sensitive|fixture|ababab/);
  }
  assert.equal((await authorize(null)).status, 503);
});
