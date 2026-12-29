import { createDecipheriv, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { createAnalyticsServer } from "../src/api/server.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import {
  DIVAR_PRIVATE_CONTACT_PATH,
  DIVAR_PRIVATE_LOGIN_PATH,
  DIVAR_PRIVATE_LOOKUP_PATH,
  DIVAR_PRIVATE_VERIFY_PATH,
} from "../src/security/divarPrivateContact.js";

const origin = "https://analytics.example.test";
const listingToken = "public-listing";
const privateAccessToken = "opaque-private-access-token";
const phone = "09120000000";

async function setup(t, { enabled = true, contactResponse, scopes = ["analytics:read", "analytics:admin"] } = {}) {
  const key = randomBytes(32);
  const calls = [];
  const logs = [];
  const identity = new AnalyticsIdentityAdapter({
    enabled: true,
    dashboardOrigin: origin,
    sessionSecret: "mock-private-contact-secret-for-testing-only",
    client: {
      async status() {
        return {
          scopes,
          accountStatus: "active",
          authorizationCheckedAt: new Date(),
          authorizationCacheMaxAgeSeconds: 30,
          sessionExpiresAt: new Date(Date.now() + 3_600_000),
        };
      },
    },
  });
  await identity.repository.createSession({
    digest: identity.digest("alice"),
    subject: "507f1f77bcf86cd799439011",
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 3_600_000),
  });
  const server = createAnalyticsServer({
    identityAdapter: identity,
    config: {
      paths: {},
      security: {},
      search: {},
      openai: {},
      divar: {
        enabled: false,
        privateContactEnabled: enabled,
        tokenKey: key.toString("base64"),
      },
    },
    store: {
      getListing: (value) => value === listingToken
        ? { token: listingToken, url: `https://divar.ir/v/${listingToken}` }
        : null,
    },
    analytics: {},
    crawler: {},
    logger: Object.fromEntries(["info", "warn", "error"].map((level) => [
      level,
      (...args) => logs.push(args),
    ])),
    divarPrivateOptions: {
      async fetchImpl(url, options) {
        calls.push({ url, options });
        if (url.endsWith("/v8/auth/open-initiate-page")) {
          const body = JSON.parse(options.body);
          if (body.specification.page === 0) return Response.json({});
          return Response.json({
            page: {
              widget_list: [
                {
                  widget_type: "I_HIDDEN_ROW",
                  data: { string_field: { key: "pre_auth_session_id", default: "private-session" } },
                },
                {
                  widget_type: "I_HIDDEN_ROW",
                  data: { string_field: { key: "device_id", default: "private-device" } },
                },
              ],
            },
          });
        }
        if (url.endsWith("/v8/authenticate/signinup/code/consume")) {
          return new Response(JSON.stringify({ status: "OK" }), {
            headers: { "set-cookie": `sAccessToken=${privateAccessToken}; Path=/; HttpOnly` },
          });
        }
        if (url.endsWith(`/v8/postcontact/web/contact_info_v2/${listingToken}`)) {
          if (contactResponse) return contactResponse();
          return Response.json({
            widget_list: [{ data: { value: "+989120000000" } }],
          });
        }
        throw new Error(`Unexpected provider URL: ${url}`);
      },
    },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  function request(route, { method = "GET", body, requestOrigin = origin } = {}) {
    return fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method,
      headers: {
        cookie: "owj_analytics_session=alice",
        origin: requestOrigin,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  return { request, calls, logs, identity, key };
}

test("private contact login, verification and lookup use protected server-side storage", async (t) => {
  const { request, calls, logs, identity, key } = await setup(t);
  assert.equal((await request(DIVAR_PRIVATE_LOGIN_PATH, {
    method: "POST",
    body: { phone },
  })).status, 200);
  assert.equal((await request(DIVAR_PRIVATE_VERIFY_PATH, {
    method: "POST",
    body: { code: "123456" },
  })).status, 200);
  assert.deepEqual(await (await request(DIVAR_PRIVATE_LOOKUP_PATH, {
    method: "POST",
    body: { listingToken },
  })).json(), { phone });
  const status = await (await request(DIVAR_PRIVATE_CONTACT_PATH)).json();
  assert.equal(status.status, "connected");
  assert.equal(typeof status.expiresAt, "string");

  const stored = await identity.repository.getDivarPrivateSession(identity.digest("alice"), new Date());
  const bytes = Buffer.from(stored.divarPrivateEncryptedToken, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(identity.digest("alice")));
  decipher.setAuthTag(bytes.subarray(12, 28));
  assert.equal(
    Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString(),
    privateAccessToken,
  );
  assert.doesNotMatch(JSON.stringify([stored, logs]), /opaque-private-access-token/);
  assert.equal(calls.length, 4);
  assert.equal(JSON.parse(calls[1].options.body).specification.data.data.phone.str.value, phone);

  assert.equal((await request(DIVAR_PRIVATE_CONTACT_PATH, { method: "DELETE" })).status, 200);
  assert.deepEqual(await (await request(DIVAR_PRIVATE_CONTACT_PATH)).json(), { status: "disconnected" });
});

test("private contact routes enforce origin, input and listing checks", async (t) => {
  const { request, calls } = await setup(t);
  assert.equal((await request(DIVAR_PRIVATE_LOGIN_PATH, {
    method: "POST",
    requestOrigin: "https://other.example.test",
    body: { phone },
  })).status, 403);
  assert.equal((await request(DIVAR_PRIVATE_LOGIN_PATH, {
    method: "POST",
    body: { phone: "123" },
  })).status, 400);
  assert.equal((await request(DIVAR_PRIVATE_VERIFY_PATH, {
    method: "POST",
    body: { code: "bad" },
  })).status, 400);
  assert.equal((await request(DIVAR_PRIVATE_LOOKUP_PATH, {
    method: "POST",
    body: { listingToken: "missing" },
  })).status, 404);
  assert.equal((await request(DIVAR_PRIVATE_LOOKUP_PATH, {
    method: "POST",
    body: { listingToken },
  })).status, 401);
  assert.deepEqual(calls, []);
});

test("private contact is opt-in and disabled status makes no provider request", async (t) => {
  const { request, calls } = await setup(t, { enabled: false });
  assert.deepEqual(await (await request(DIVAR_PRIVATE_CONTACT_PATH)).json(), { status: "unavailable" });
  assert.equal((await request(DIVAR_PRIVATE_LOGIN_PATH, {
    method: "POST",
    body: { phone },
  })).status, 503);
  assert.deepEqual(calls, []);
});

for (const [reason, upstreamStatus, contactResponse] of [
  ["DIVAR_REQUEST_FAILED", 503, () => new Response("sensitive details", { status: 503 })],
  ["DIVAR_RESPONSE_INVALID", 200, () => new Response("sensitive details")],
  ["ECONNRESET", null, () => { throw new Error("sensitive details", { cause: { code: "ECONNRESET" } }); }],
  ["UNEXPECTED_ERROR", null, () => { throw new Error("sensitive details"); }],
  ["NO_CONTACT_NUMBER", null, () => Response.json({ widget_list: [] })],
]) {
  test(`contact diagnostics correlate ${reason} without exposing private data`, async (t) => {
    const { request, logs } = await setup(t, { contactResponse });
    await request(DIVAR_PRIVATE_LOGIN_PATH, { method: "POST", body: { phone } });
    await request(DIVAR_PRIVATE_VERIFY_PATH, { method: "POST", body: { code: "123456" } });
    const response = await request(DIVAR_PRIVATE_LOOKUP_PATH, { method: "POST", body: { listingToken } });
    const requestId = response.headers.get("x-request-id");
    assert.ok(requestId);
    const empty = reason === "NO_CONTACT_NUMBER";
    assert.equal(response.status, empty ? 200 : 502);
    assert.deepEqual(await response.json(), empty ? { phone: null } : { error: "divar-private-contact-unavailable" });
    const event = empty ? "divar.private-contact.empty" : "divar.private-contact.failed";
    const context = logs.find(([name]) => name === event)?.[2];
    assert.deepEqual(context, { requestId, path: DIVAR_PRIVATE_LOOKUP_PATH, reason, ...(empty ? {} : { upstreamStatus }) });
    assert.ok(logs.some(([name, , fields]) => name === "http.request" && fields.requestId === requestId));
    for (const secret of [phone, privateAccessToken, listingToken, "sensitive details"]) {
      assert.ok(!JSON.stringify(logs).includes(secret));
    }
  });
}


test("personal sessions cannot check a poster against a specific provider", async t => {
  const { request, calls } = await setup(t, { scopes: ["analytics:catalog"] });
  const result = await request(DIVAR_PRIVATE_LOOKUP_PATH, { method: "POST", body: { listingToken } });
  assert.equal(result.status, 403);
  assert.deepEqual(calls, []);
});
