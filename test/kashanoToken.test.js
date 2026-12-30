import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "../kashano/client.js";
import { settings } from "../kashano/config.js";
import { service } from "../kashano/services/kashanoService.js";
import { kashanoTokenStatus, updateKashanoToken, workerTokenStore } from "../src/kashano/tokenStore.js";

const env = {
  MONGODB_URI: "test", MONGODB_DB_NAME: "kashano_trial", KASHANO_PRIVATE_KEY: "ab".repeat(32),
  KASHANO_ENABLED: "true", KASHANO_DEV_ID: "synthetic-device", KASHANO_AUTH_TOKEN: "synthetic-env",
};

function fixture(overrides = {}) {
  const config = settings({ ...env, ...overrides }, "start");
  let doc;
  const matches = filter => doc && Object.keys(filter).every(key => filter[key] === doc[key]);
  const tokens = {
    async findOne(filter, { projection } = {}) {
      if (!matches(filter)) return null;
      if (!projection) return structuredClone(doc);
      return Object.fromEntries(Object.keys(doc).filter(key => projection[key]).map(key => [key, doc[key]]));
    },
    async replaceOne(filter, value) { doc = structuredClone(value); },
    async updateOne(filter, update) {
      if (!doc && update.$setOnInsert) doc = { ...filter, ...update.$setOnInsert };
      if (!matches(filter)) return { matchedCount: 0 };
      Object.assign(doc, update.$set);
      return { matchedCount: 1 };
    },
  };
  const wakeups = [];
  const connection = {
    db: { databaseName: env.MONGODB_DB_NAME, collection(name) {
      assert.equal(name, "kashano_state");
      return { async updateOne(filter, update) {
        wakeups.push({ filter, update });
        return { modifiedCount: 1 };
      } };
    } },
    getClient: () => ({ db: () => ({ collection(name) {
      assert.equal(name, "kashano_private_tokens");
      return tokens;
    } }) }),
  };
  const tokenStore = workerTokenStore(connection, config);
  return {
    config, wakeups, connection, tokens, tokenStore, doc: () => doc,
    status: () => kashanoTokenStatus(connection, env),
    change: body => updateKashanoToken(connection, body, "operator", env),
    api: fetchImpl => service(createClient({ ...config, tokenStore }, { wait: async () => {}, fetchImpl })),
  };
}

test("manual replacement reloads before the next request, resets only auth backoff and exposes no secret", async () => {
  const { tokenStore, api, status, change, doc, wakeups } = fixture();
  await tokenStore.initialize();
  assert.equal((await status()).source, "worker");
  assert.doesNotMatch(JSON.stringify(doc()), /synthetic/);
  const calls = [];
  const client = api(async (url, options) => {
    calls.push(options.headers.authorization);
    if (calls.length === 1) return new Response("denied", { status: 401 });
    if (calls.length === 3) return new Response("no access", { status: 403 });
    return Response.json({ state: "SERVICE_STATE_ACTIVE", activeDays: 11 });
  });
  await assert.rejects(client.checkFilingStatus(), /access-denied/);
  assert.equal((await status()).status, "rejected");
  assert.equal((await status()).httpStatus, 401);
  const blocked = { status: "blocked", reason: "access-denied", nextPoll: new Date(Date.now() + 1800000) };
  assert.equal(await tokenStore.resume(blocked), false);
  const result = await change({ action: "replace", token: "Bearer replacement-secret+==" });
  assert.equal(result.status, "pending");
  assert.equal(result.checkedAt, null);
  assert.equal(doc().updatedBy, "operator");
  assert.ok(doc().encrypted);
  assert.doesNotMatch(JSON.stringify(doc()), /replacement-secret|synthetic/);
  assert.doesNotMatch(JSON.stringify(result), /secret|operator|revision|encrypted|device/);
  assert.equal(await tokenStore.resume({ ...blocked, reason: "cooldown" }), false);
  assert.equal(await tokenStore.resume({ ...blocked, status: "running" }), false);
  assert.equal(await tokenStore.resume(blocked), true);
  assert.equal(wakeups.length, 1);
  assert.deepEqual(wakeups[0].filter.nextPoll, blocked.nextPoll);
  assert.deepEqual(Object.keys(wakeups[0].update.$min), ["nextPoll"]);
  assert.equal(await client.checkFilingStatus(), 11);
  assert.equal((await status()).status, "accepted");
  await assert.rejects(client.fetchLeadsList(0, 5), /access-denied/);
  assert.equal((await status()).httpStatus, 403);
  assert.deepEqual(calls, ["Bearer synthetic-env", "Bearer replacement-secret+==", "Bearer replacement-secret+=="]);
});

test("revoke clears ciphertext and blocks fallback, stale responses, previews and future workers", async () => {
  const { tokenStore, api, status, change, doc, connection, config } = fixture();
  await change({ action: "replace", token: "private-first" });
  await tokenStore.initialize();
  let calls = 0;
  const client = api(async () => {
    calls++;
    return Response.json({ state: "SERVICE_STATE_ACTIVE" });
  });
  const first = await tokenStore.current();
  await client.checkFilingStatus();
  await change({ action: "replace", token: "private-second" });
  await assert.rejects(client.fetchLeadsList(0, 1), /token-changed/);
  await assert.rejects(tokenStore.report(first.revision, 403), /token-changed/);
  assert.equal((await status()).status, "pending");
  await change({ action: "revoke" });
  assert.equal(Object.hasOwn(doc(), "encrypted"), false);
  await assert.rejects(client.checkFilingStatus(), /token-revoked/);
  assert.equal(calls, 1);
  const restarted = workerTokenStore(connection, config);
  await restarted.initialize();
  await assert.rejects(restarted.current(), /token-revoked/);
  await assert.rejects(workerTokenStore(connection, config, { preview: true }).current(), /token-revoked/);
  assert.equal((await status()).status, "revoked");
  await change({ action: "replace", token: "private-third" });
  assert.equal((await restarted.current()).token, "private-third");
});

test("missing environment token supports later replacement, expiry hints and failed decryption", async () => {
  const { tokenStore, status, change, doc } = fixture({ KASHANO_AUTH_TOKEN: "" });
  await tokenStore.initialize();
  assert.equal((await status()).status, "missing");
  await assert.rejects(tokenStore.current(), /token-required/);
  for (const exp of [100, "2001-01-01T00:00:00Z"]) {
    const blob = Buffer.from(JSON.stringify({ exp, name: "private" })).toString("base64");
    const result = await change({ action: "replace", token: "a." + blob + ".b" });
    assert.equal(result.status, "expired");
    assert.ok(result.expiresAt);
    assert.doesNotMatch(JSON.stringify(result), /name|private/);
  }
  await change({ action: "replace", token: "new-session" });
  doc().encrypted = "invalid";
  await assert.rejects(tokenStore.current(), /token-store-unavailable/);
  assert.equal((await status()).status, "unavailable");
});

test("reject malformed inputs, avoid leaking database errors, and preserve read-only preview", async () => {
  const { connection, config, tokens, change, doc } = fixture();
  for (const body of [null, {}, { action: "revoke", token: "ignored" }, { action: "other" },
    ...["", "Bearer ", {}, "a\nprivate", "secret token", "A".repeat(8200)].map(token => ({ action: "replace", token }))]) {
    await assert.rejects(change(body), { status: 400, code: "invalid-token-input" });
  }
  const preview = workerTokenStore(connection, config, { preview: true });
  const requested = await preview.current();
  await preview.report(requested.revision, 200);
  assert.equal(doc(), undefined);
  assert.equal((await kashanoTokenStatus(connection, {})).canUpdate, false);
  tokens.replaceOne = async () => { throw new Error("private diagnostic"); };
  await assert.rejects(change({ action: "replace", token: "sensitive" }), { status: 503, message: "token-store-unavailable" });
});
