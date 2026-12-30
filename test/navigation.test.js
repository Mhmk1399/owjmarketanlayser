import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { createAnalyticsServer } from "../src/api/server.js";

const analystToken = "test-analyst-token-00000000000000000";
const analystHeaders = { authorization: `Bearer ${analystToken}` };

test("the legacy data quality endpoints require a Web superadmin even when HTML is requested", async (t) => {
  const directory = path.join(os.tmpdir(), `owj-navigation-${randomUUID()}`);
  const operatorToken = "test-operator-token-0000000000000000";
  const identityAdapter = {
    enabled: true,
    async authenticate(request, { requiredScope }) {
      const { cookie } = request.headers;
      if (!cookie) return { ok: false, status: 401, error: "session-required" };
      const scopes = ["analytics:read", "analytics:operate"];
      if (cookie === "owj_analytics_session=superadmin") scopes.push("analytics:admin");
      if (!scopes.includes(requiredScope)) return { ok: false, status: 403, error: "forbidden" };
      return { ok: true, principal: "test-user", scopes };
    },
  };
  const server = createAnalyticsServer({
    identityAdapter,
    config: {
      paths: {
        scoredListings: path.join(directory, "scored-listings.json"),
        scoringReport: path.join(directory, "scoring-report.json"),
      },
      security: { analystToken, operatorToken },
    },
    store: { getListings: () => [] },
    analytics: {},
    crawler: {},
    logger: { info() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const page = await fetch(`${origin}/data-quality`, {
    headers: { accept: "text/html" },
  });
  assert.equal(page.status, 401);
  assert.match(page.headers.get("content-type"), /application\/json/);
  assert.equal((await page.json()).error, "session-required");

  for (const endpoint of ["/data-quality-data", "/data-quality"]) {
    const request = (headers = {}) => fetch(`${origin}${endpoint}`, {
      headers: { accept: "application/json", ...headers },
    });
    for (const headers of [{}, analystHeaders, { authorization: `Bearer ${operatorToken}` }]) {
      const denied = await request(headers);
      assert.equal(denied.status, 401, endpoint);
      assert.equal((await denied.json()).error, "session-required");
    }
    const forbidden = await request({ cookie: "owj_analytics_session=operator" });
    assert.equal(forbidden.status, 403, endpoint);
    assert.equal((await forbidden.json()).error, "forbidden");
    const response = await request({ cookie: "owj_analytics_session=superadmin" });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /application\/json/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).inventory.total, 0);
  }
});

test("listings API defaults and caps pages at 40 and forwards pagination to the store", async (t) => {
  const requests = [];
  const server = createAnalyticsServer({
    config: { paths: {} },
    store: { async queryListings(options) {
      requests.push(options);
      return { total: 81, listings: Array.from({ length: Math.min(options.limit, Math.max(0, 81 - options.offset)) }, (_, i) => ({ token: String(options.offset + i) })) };
    } },
    analytics: {}, crawler: {}, logger: { info() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const first = await (await fetch(`${origin}/listings`)).json();
  assert.equal(first.limit, 40);
  assert.equal(first.listings.length, 40);
  assert.equal(first.hasMore, true);
  const second = await (await fetch(`${origin}/listings?offset=40&limit=500&status=active&district=%D9%88%D9%86%DA%A9&district=%D9%82%D9%84%D9%87%DA%A9&minScore=65&maxRisk=30&scoreBand=promising`)).json();
  assert.equal(second.offset, 40);
  assert.equal(second.limit, 40);
  assert.equal(second.listings[0].token, "40");
  assert.equal(requests[1].status, "active");
  assert.deepEqual(requests[1].districts, ["ونک", "قلهک"]);
  assert.equal(requests[1].minScore, 65);
  assert.equal(requests[1].maxRisk, 30);
  assert.equal(requests[1].scoreBand, "promising");
  const last = await (await fetch(`${origin}/listings?offset=80`)).json();
  assert.equal(last.listings.length, 1);
  assert.equal(last.hasMore, false);
});
