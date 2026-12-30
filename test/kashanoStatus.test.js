import test from "node:test";
import assert from "node:assert/strict";
import { kashanoStatus } from "../src/api/kashanoStatus.js";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { workerHealth, healthHandler } from "../kashano/workerHealth.js";
import { probe } from "../kashano/health.js";
import { feedKey } from "../src/kashano/filters.js";

function fixture(feed = null, pending = 0, oldest = null) {
  const reads = {};
  const record = (key, response) => async (filter, options) => {
    reads[key] = { filter, options };
    return response;
  };
  const collections = {
    kashano_state: { findOne: record("feed", feed) },
    kashano_jobs: { countDocuments: record("count", pending), findOne: record("oldest", oldest) },
  };
  return { db: { collection: name => collections[name] }, reads };
}

test("Kashano status reads bounded current-feed checkpoints and pending details only", async () => {
  const when = new Date(Date.now() - 120_000);
  const iso = when.toISOString();
  const { db, reads } = fixture({
    status: "partial", heartbeat: when, lastPollAt: when, lastWriteAt: when, lastSweepAt: when,
    nextPoll: when, activeDays: 0, failures: 0, failed: 1, rejected: 2, captured: 3, pending: 900, owner: "private", diagnostic: "private",
    reason: "private", privateCursor: "private", _id: "private",
  }, 13, { due: when, _id: "private", facts: { contact: "private" } });
  const result = await kashanoStatus(db);
  const now = reads.oldest.filter.due.$lte;
  assert.ok(now instanceof Date);
  assert.deepEqual(result, {
    status: "partial", heartbeatAt: iso, lastPollAt: iso, lastWriteAt: iso, lastSweepAt: iso,
    nextPollAt: iso, activeDays: 0, lastPollAgeSeconds: Math.floor((now - when) / 1000),
    consecutiveFailures: 0, failedDetails: 1, rejected: 2, captured: 3, pending: 13, oldestDueAt: iso,
    oldestDueAgeSeconds: Math.floor((now - when) / 1000),
  });
  assert.deepEqual(reads.feed.filter, { _id: "feed", feedKey: { $in: [feedKey, null] } });
  assert.deepEqual(reads.feed.options.projection, {
    _id: 0, status: 1, heartbeat: 1, leaseUntil: 1, lastPollAt: 1, lastWriteAt: 1,
    lastSweepAt: 1, nextPoll: 1, activeDays: 1, failures: 1, failed: 1, rejected: 1, captured: 1,
  });
  assert.deepEqual(reads.count.filter, { feedKey, pending: true });
  assert.deepEqual(reads.oldest.filter, { feedKey, pending: true, due: { $lte: now } });
  assert.deepEqual(reads.oldest.options.sort, { due: 1, _id: 1 });
  assert.deepEqual(reads.oldest.options.projection, { _id: 0, due: 1 });
  for (const { options } of Object.values(reads)) {
    assert.equal(options.timeoutMS, 2000);
    assert.ok(options.maxTimeMS > 0 && options.maxTimeMS <= 2000);
  }
});

test("Kashano status treats missing and malformed checkpoints as unknown", async () => {
  for (const feed of [null, {
    status: "private", activeDays: "private", heartbeat: "private", lastPollAt: new Date(NaN),
    lastWriteAt: -1, nextPoll: new Date(0),
  }]) {
    assert.deepEqual(await kashanoStatus(fixture(feed).db), {
      status: "unknown", heartbeatAt: null, lastPollAt: null, lastWriteAt: null,
      lastSweepAt: null, nextPollAt: null, activeDays: null, lastPollAgeSeconds: null,
      consecutiveFailures: null, failedDetails: null, rejected: null, captured: null, pending: 0,
      oldestDueAt: null, oldestDueAgeSeconds: null,
    });
  }
});

test("Kashano status distinguishes a lost lease from an active worker", async () => {
  for (const [leaseUntil, status] of [[new Date(Date.now() + 60_000), "running"], [new Date(0), "stalled"]]) {
    const { db } = fixture({ status: "running", leaseUntil, nextPoll: new Date() }, 1);
    const result = await kashanoStatus(db);
    assert.equal(result.status, status);
    assert.equal(result.nextPollAt, null);
    assert.equal(result.oldestDueAt, null);
    assert.equal(result.oldestDueAgeSeconds, null);
  }
});

test("Kashano status reports database failures without exposing diagnostics", async () => {
  const { db } = fixture();
  db.collection("kashano_jobs").countDocuments = async () => { throw new Error("private diagnostic"); };
  await assert.rejects(kashanoStatus(db), { status: 503, message: "kashano-status-unavailable" });
});

const budget = { pollMs: 60_000, pages: 3, details: 40, requestsPerMinute: 20 };

test("Kashano monitor checks the shared feed even when the process keeps waking up", async () => {
  const now = Date.now();
  const recent = new Date(now - 60_000);
  const old = new Date(now - 900_000);
  const base = { status: "complete", lastPollAt: recent, nextPoll: recent,
    heartbeat: recent, leaseUntil: new Date(now + 60_000) };
  for (const [changes, reason] of [
    [{ status: "blocked" }, "blocked"], [{ status: "stopped" }, "stopped"],
    [{ status: "failed" }, "failed"], [{ status: "running", leaseUntil: recent }, "stalled"],
    [{ status: "running", heartbeat: old }, "stalled"], [{ nextPoll: old }, "overdue"],
    [{ lastPollAt: old }, "stale"], [{ lastPollAt: null }, "no-poll"],
    [{ status: "partial", failed: 2, captured: 0 }, "details-failed"],
  ]) {
    const { db, reads } = fixture({ ...base, ...changes });
    const result = await workerHealth({ db, readyState: 1 }, budget, now, now);
    assert.deepEqual(Object.keys(reads), ["feed"]);
    assert.equal(result.healthy, false, reason);
    assert.equal(result.reason, reason);
    assert.equal(result.alive, true);
    assert.equal(result.ready, false);
  }
  for (const status of ["complete", "partial", "running"]) {
    const { db } = fixture({ ...base, status, failed: 1, captured: 5 });
    const result = await workerHealth({ db, readyState: 1 }, budget, now, now);
    assert.equal(result.healthy, true);
    assert.equal(result.ready, status === "complete");
    assert.equal(result.staleAfterSeconds, 900);
  }
  const { db } = fixture({ ...base, lastPollAt: old });
  const slower = await workerHealth({ db, readyState: 1 }, { ...budget, pollMs: 3600_000 }, now, now);
  assert.equal(slower.healthy, true);
  assert.equal((await workerHealth({ db, readyState: 1 }, budget, now - 120_000, now)).reason, "no-progress");
  assert.equal((await workerHealth({ db, readyState: 0 }, budget, now, now)).reason, "database");
  db.collection("kashano_state").findOne = async () => { throw new Error("private diagnostic"); };
  const error = await workerHealth({ db, readyState: 1 }, budget, now, now);
  assert.equal(error.reason, "database");
  assert.doesNotMatch(JSON.stringify(error), /private/);
});

test("Kashano probe limits local response size and never prints untrusted values", async () => {
  const fake = async (url, { redirect, signal }) => {
    assert.equal(url, "http://127.0.0.1:4570/health");
    assert.equal(redirect, "error");
    assert.ok(signal instanceof AbortSignal);
    return Response.json({ healthy: true, reason: "complete", alive: true, lastPollAgeSeconds: 30,
      staleAfterSeconds: 900, private: "private" });
  };
  const result = await probe(undefined, fake);
  assert.equal(result.healthy, true);
  assert.doesNotMatch(JSON.stringify(result), /private/);
  assert.equal((await probe("4570@remote", fake)).reason, "invalid-port");
  for (const response of [
    Response.json({ reason: "private" }),
    Response.json({ reason: "complete", private: "x".repeat(2048) }),
    Response.json({ reason: "complete", healthy: true }),
    Response.json({ reason: "blocked", healthy: true, alive: true, lastPollAgeSeconds: 2, staleAfterSeconds: 900 }),
  ]) {
    const invalid = await probe(4570, async () => response);
    assert.equal(invalid.healthy, false);
    assert.doesNotMatch(JSON.stringify(invalid), /private/);
  }
});

test("Kashano CLI reads only the loopback worker and fails on blocked or stale discovery", async t => {
  const feed = { status: "complete", lastPollAt: new Date(), nextPoll: new Date(), diagnostic: "private" };
  const { db } = fixture(feed);
  const server = createServer(healthHandler({ db, readyState: 1 }, budget, Date.now));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const port = server.address().port;
  const url = "http://127.0.0.1:" + port;
  const cli = async (expected, reason) => {
    const child = spawn(process.execPath, ["--import", "./test/offline.mjs", "kashano/health.js"], {
      env: { NODE_ENV: "production", KASHANO_HEALTH_PORT: String(port) }, timeout: 5000,
    });
    let text = "";
    child.stdout.on("data", chunk => { text += chunk; });
    const [exit] = await once(child, "exit");
    assert.equal(exit, expected);
    assert.equal(JSON.parse(text).reason, reason);
    assert.doesNotMatch(text, /private/);
  };
  await cli(0, "complete");
  assert.equal((await fetch(url + "/ready")).status, 200);
  assert.equal((await fetch(url + "/missing")).status, 404);
  feed.status = "partial";
  assert.equal((await fetch(url + "/ready")).status, 503);
  await cli(0, "partial");
  feed.status = "blocked";
  await cli(1, "blocked");
  feed.status = "complete";
  feed.lastPollAt = new Date(Date.now() - 901_000);
  await cli(1, "stale");
});
