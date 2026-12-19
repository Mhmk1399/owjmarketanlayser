import test from "node:test";
import assert from "node:assert/strict";
import { createAnalyticsServer } from "../src/api/server.js";
import {
  authorizeAnalyticsRequest,
  classifyAnalyticsRequest,
  validateCredentialConfiguration,
} from "../src/security/authorization.js";

const TOKENS = Object.freeze({
  consultantToken: "consultant-000000000000000000000000",
  analystToken: "analyst-000000000000000000000000000",
  operatorToken: "operator-00000000000000000000000000",
  webServiceToken: "web-service-00000000000000000000000",
});

function request(method, token = null, headers = {}) {
  return { method, headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) } };
}

test("authorization matrix classifies mutations, expensive reads, service calls, and public reads", () => {
  assert.equal(classifyAnalyticsRequest("GET", "/listings").role, "public");
  assert.equal(classifyAnalyticsRequest("POST", "/buyer-matches/search").role, "consultant");
  assert.equal(classifyAnalyticsRequest("GET", "/events").role, "analyst");
  assert.equal(classifyAnalyticsRequest("POST", "/crawl").role, "administrator");
  assert.equal(classifyAnalyticsRequest("GET", "/internal/v1/listings").audience, "service");
  assert.equal(classifyAnalyticsRequest("POST", "/future-route").role, "administrator");
});

test("privileged requests fail closed for missing, wrong, and under-scoped credentials", () => {
  const missing = authorizeAnalyticsRequest(request("POST"), "/crawl", {});
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 503);
  assert.equal(missing.error, "operator-auth-not-configured");
  assert.equal(authorizeAnalyticsRequest(request("POST", "wrong"), "/crawl", TOKENS).status, 401);
  assert.equal(authorizeAnalyticsRequest(request("POST", TOKENS.consultantToken), "/crawl", TOKENS).status, 403);
  assert.equal(authorizeAnalyticsRequest(request("POST", TOKENS.operatorToken), "/crawl", TOKENS).ok, true);
  assert.equal(authorizeAnalyticsRequest(request("GET"), "/listings", {}).ok, true);
});

test("only the install manifest, push worker, favicon and versioned PNG files extend the public asset routes", () => {
  for (const path of ["/market.webmanifest", "/market-sw.js", "/favicon.ico", "/assets/owj-market-v1/icon-192.png"]) {
    for (const method of ["GET", "HEAD"]) assert.equal(classifyAnalyticsRequest(method, path).audience, "public");
    assert.equal(authorizeAnalyticsRequest(request("POST"), path, TOKENS).ok, false);
  }
  for (const path of ["/future.webmanifest", "/other-sw.js", "/other.ico", "/assets/private/icon.png",
    "/assets/owj-market-v1/notes.json", "/assets/owj-market-v1/more/icon.png", "/internal/v1/listings"]) {
    assert.equal(authorizeAnalyticsRequest(request("GET"), path, TOKENS).ok, false);
  }
});

test("install metadata and versioned icons are served with correct MIME and cache headers", async (t) => {
  const server = createAnalyticsServer({
    config: { paths: {}, security: TOKENS }, store: {}, analytics: {}, crawler: {},
    logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const manifest = await fetch(origin + "/market.webmanifest");
  const worker = await fetch(origin + "/market-sw.js");
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get("content-type"), /javascript/);
  assert.equal(worker.headers.get("cache-control"), "no-cache");
  assert.match(await worker.text(), /addEventListener\("push"/);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get("content-type"), /^application\/manifest\+json\b/);
  assert.equal(manifest.headers.get("cache-control"), "no-cache");
  const { icons, name, short_name: shortName, start_url: startUrl } = await manifest.json();
  assert.equal(name, "رصدخانه بازار اوج ملک");
  assert.equal(shortName, "بازار اوج ملک");
  assert.equal(startUrl, "/catalog");
  assert.ok(icons.some((icon) => icon.sizes === "192x192"));
  assert.ok(icons.some((icon) => icon.sizes === "512x512"));
  for (const { src } of icons) {
    const path = new URL(src, manifest.url);
    assert.equal(path.origin, origin);
    assert.match(path.pathname, /^\/assets\/owj-market-v1\/[A-Za-z0-9_-]+\.png$/);
    const response = await fetch(path, { method: "HEAD" });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.match(response.headers.get("cache-control"), /immutable/);
  }
  const favicon = await fetch(origin + "/favicon.ico");
  assert.equal(favicon.status, 200);
  assert.equal(favicon.headers.get("content-type"), "image/x-icon");
  assert.equal(favicon.headers.get("cache-control"), "no-cache");
  assert.deepEqual([...new Uint8Array(await favicon.arrayBuffer()).slice(0, 4)], [0, 0, 1, 0]);
  assert.equal((await fetch(origin + "/internal/v1/listings")).status, 401);
});

test("internal service authentication is separate from crawler and operator credentials", () => {
  const path = "/internal/v1/listings";
  assert.equal(authorizeAnalyticsRequest(request("GET", TOKENS.operatorToken), path, TOKENS).status, 401);
  assert.equal(authorizeAnalyticsRequest(request("GET", TOKENS.webServiceToken), path, TOKENS).ok, true);
  assert.equal(authorizeAnalyticsRequest(request("GET"), path, {}).status, 503);
});

test("credential validation rejects short or reused secrets", () => {
  assert.throws(() => validateCredentialConfiguration({ operatorToken: "short" }), /at least 32/);
  assert.throws(() => validateCredentialConfiguration({
    operatorToken: TOKENS.operatorToken,
    analystToken: TOKENS.operatorToken,
  }), /distinct/);
  assert.throws(() => validateCredentialConfiguration(TOKENS, {
    crawlerControlToken: TOKENS.operatorToken,
  }), /distinct/);
  assert.doesNotThrow(() => validateCredentialConfiguration(TOKENS));
});

test("direct HTTP access cannot invoke a mutation without application authorization", async (t) => {
  let starts = 0;
  const server = createAnalyticsServer({
    config: { paths: {}, security: TOKENS },
    store: { getListings: () => [] }, analytics: {},
    crawler: { start() { starts += 1; return { started: true }; } },
    logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/crawl`;
  assert.equal((await fetch(url, { method: "POST", headers: { "x-forwarded-for": "127.0.0.1" } })).status, 401);
  assert.equal(starts, 0);
  assert.equal((await fetch(url, {
    method: "POST", headers: { authorization: `Bearer ${TOKENS.operatorToken}` },
  })).status, 202);
  assert.equal(starts, 1);
});

test("internal listing adapter accepts only the Web service credential", async (t) => {
  const server = createAnalyticsServer({
    config: { paths: {}, security: TOKENS },
    store: { async queryListings() { return { total: 0, listings: [] }; } },
    analytics: {}, crawler: {}, logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/internal/v1/listings`;
  assert.equal((await fetch(url)).status, 401);
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${TOKENS.webServiceToken}` },
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).total, 0);
});

test("listing photo lookup is service-only, bounded and returns just public image URLs", async t => {
  const calls = [];
  const server = createAnalyticsServer({
    config: { paths: {}, security: TOKENS }, store: { async listingPhotos(tokens) {
      calls.push(tokens);
      return [{ token: "sample", images: [{ url: "https://s100.divarcdn.com/cover.webp", alt: "private" }], notes: "private" }];
    } }, analytics: {}, crawler: {}, logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const send = (tokens, credential) => fetch(`http://127.0.0.1:${server.address().port}/internal/v1/listing-photos`, {
    method: "POST", headers: { authorization: `Bearer ${credential}`, "content-type": "application/json" },
    body: JSON.stringify({ tokens }),
  });
  assert.notEqual((await send(["sample"], TOKENS.consultantToken)).status, 200);
  assert.equal((await send(Array(51).fill("sample"), TOKENS.webServiceToken)).status, 400);
  const result = await send(["sample", "sample"], TOKENS.webServiceToken);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { listings: [{ token: "sample", images: [{ url: "https://s100.divarcdn.com/cover.webp" }] }] });
  assert.deepEqual(calls, [["sample"]]);
});

test("internal valuation adapter returns only an existing precomputed valuation", async (t) => {
  let requestedToken = null;
  const server = createAnalyticsServer({
    config: { paths: {}, security: TOKENS },
    store: { async listingValuation(token) {
      requestedToken = token;
      return { token, modelVersion: "v1", estimatedPrice: 10, scoringStatus: "available-experimental" };
    } },
    analytics: {}, crawler: {}, logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/internal/v1/listings/public-token/valuation`,
    { headers: { authorization: `Bearer ${TOKENS.webServiceToken}` } },
  );
  assert.equal(response.status, 200);
  assert.equal(requestedToken, "public-token");
  assert.equal((await response.json()).scoringStatus, "available-experimental");
});
