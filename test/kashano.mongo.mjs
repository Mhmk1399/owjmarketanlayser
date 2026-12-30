import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { promisify } from "node:util";
import { execFile, spawn } from "node:child_process";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createServer } from "node:net";
import mongoose from "mongoose";
import { stagingStore } from "../kashano/models/KashanoLead.js";
import { defaultAreas, feedKey } from "../kashano/feed.js";
import { Worker } from "../kashano/engine.js";
import { kashanoCatalog } from "../src/api/kashanoCatalog.js";
import { FeedError } from "../kashano/client.js";
import { createAnalyticsServer } from "../src/api/server.js";
import { catalogPhoto, staffListing } from "../src/api/staffCatalog.js";
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";
import { MongoMarketStore } from "../src/storage/mongoMarketStore.js";
import { privateRecords, privateSettings } from "../src/kashano/privateRecords.js";

async function activeScores(db, tokens) {
  await db.collection("modelversions").insertOne({ modelId: "fixture", kind: "batch-price", status: "active", generatedAt: new Date() });
  await db.collection("listingscores").insertMany(tokens.map((token, i) => ({
    token, modelId: "fixture", recommendation: 78 + i, confidence: 83, risk: 9, generatedAt: new Date(),
  })));
}

function marketHeaders(subject) {
  return {
    authorization: "Bearer test-web-service",
    "x-owj-service": "owj-web",
    "x-owj-subject": subject,
    "x-owj-authorization-established-at": new Date(Date.now() - 10000).toISOString(),
  };
}

async function isolatedMongo(t) {
  const cache = join(homedir(), ".cache", "mongodb-binaries");
  const cached = (await readdir(cache).catch(() => [])).find(name => /^mongod-.*\d$/.test(name));
  const binary = process.env.MONGOD_BINARY || (cached && join(cache, cached)) || "mongod";
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const dir = await mkdtemp(join(tmpdir(), "kashano-rs-"));
  const child = spawn(binary, ["--port", String(port), "--bind_ip", "127.0.0.1", "--dbpath", dir,
    "--replSet", "trial", "--wiredTigerCacheSizeGB", "0.25", "--logpath", join(dir, "mongo.log")], { stdio: "ignore" });
  t.after(async () => {
    await mongoose.disconnect();
    if (child.pid && child.exitCode === null && !child.signalCode) {
      child.kill("SIGTERM");
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  await once(child, "spawn");
  const host = "127.0.0.1:" + port;
  const uri = "mongodb://" + host + "/kashano_trial";
  const client = new mongoose.mongo.MongoClient(uri + "?directConnection=true", { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    await client.db("admin").command({ replSetInitiate: { _id: "trial", members: [{ _id: 0, host }] } });
  } finally { await client.close(); }
  await mongoose.connect(uri + "?replicaSet=trial", { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 15000 });
  return mongoose.connection;
}

test("replica set: recover gaps, fence ownership, replay and refresh without affecting the catalog", async t => {
  const connection = await isolatedMongo(t);
  const archive = { database: "kashano_trial_private", key: Buffer.alloc(32, 6), retentionDays: 30 };
  const db = stagingStore(connection, console, archive);
  await db.init();
  const config = { batchSize: 5, pages: 2, details: 2, pollMs: 10000, refreshMs: 3600000, backlog: 100, currency: "TOMAN", attempts: 2 };
  const makeWorker = () => new Worker(db, config, { fetchImpl: async () => { throw new Error("offline"); } });
  const a = makeWorker();
  const b = makeWorker();
  const rows = Array.from({ length: 6 }, (_, id) => ({ _id: String(id), eType: "APARTMENT",
    address: {areaID:167}, dealType: "SALE_OR_EXCHANGE", sizeSubs: 100, phone: "09120000000" }));
  await db.state.updateOne({ _id: "feed" }, { $set: { offset: 450, pageKey: "unfiltered" } });
  const offsets = [];
  let gap = true;
  let price = 10000000000;
  let blocked = false;
  const api = {
    fetchAreas: async () => defaultAreas,
    checkFilingStatus: async () => 10,
    async fetchLeadsList(first, count) {
      offsets.push(first);
      if (first && gap) throw new FeedError("invalid-list");
      return rows.slice(first, first + count);
    },
    async fetchLeadDetail(id) {
      if (blocked) throw new FeedError("access-denied", 1800000);
      return { _id: id, totalPrice: price, contact: { name: "private-name" } };
    },
  };
  a.api = b.api = api;
  const resume = () => db.state.updateOne({ _id: "feed" }, { $set: { nextPoll: new Date(0) } });
  const results = await Promise.all([a.cycle(), b.cycle()]);
  assert.deepEqual(results.map(r => r.status).sort(), ["partial", "waiting"]);
  assert.equal((await db.status()).feed.offset, 4);
  assert.deepEqual(offsets, [0, 4]);
  assert.equal((await db.status()).filteredListings, 2);
  const firstPage = await kashanoCatalog(connection.db, new URLSearchParams());
  assert.deepEqual(firstPage.totals, { all: 5, ready: 2, pending: 3, issue: 0 });
  assert.equal(firstPage.listings[0].coverage.contactName, true);
  assert.equal(firstPage.listings[0].price, price);
  assert.doesNotMatch(JSON.stringify(firstPage), /private-name|09120000000|encrypted|contactPhone/);
  const pendingPage = await kashanoCatalog(connection.db, new URLSearchParams({ status: "pending", q: "هروی" }));
  assert.equal(pendingPage.listings.length, 3);
  assert.ok(pendingPage.listings.every(row => row.coverage === null));
  const missing = await kashanoCatalog(connection.db, new URLSearchParams({ missing: "images" }));
  assert.equal(missing.totals.all, 2);
  assert.equal((await kashanoCatalog(connection.db, new URLSearchParams({ q: ".*" }))).totals.all, 0);
  const wrongUnit = new Worker(db, { ...config, currency: "RIAL" });
  await assert.rejects(wrongUnit.cycle(), /price-unit-conflict/);
  assert.equal(await db.store.listingModel.countDocuments(), 2);
  assert.equal(await db.jobs.countDocuments(), 5);
  gap = false;
  await resume();
  assert.equal((await b.cycle()).status, "complete");
  assert.equal(await db.jobs.countDocuments(), 6);
  assert.equal((await db.status()).feed.offset, 0);
  blocked = true;
  await resume();
  assert.equal((await b.cycle()).status, "blocked");
  assert.equal((await a.cycle()).status, "waiting");
  assert.equal(await db.jobs.countDocuments({ attempts: { $gt: 0 } }), 0);
  blocked = false;
  await resume();
  await a.cycle();
  assert.equal(await db.store.listingModel.countDocuments(), 6);
  const refresh = async () => {
    await resume();
    await db.jobs.updateOne({ _id: "0" }, { $set: { due: new Date(0) } });
    return a.cycle();
  };
  assert.equal((await refresh()).unchanged, 1);
  assert.equal(await db.store.observationModel.countDocuments(), 6);
  price *= 2;
  assert.equal((await refresh()).changed, 1);
  assert.equal(await db.store.observationModel.countDocuments(), 7);
  assert.equal(await db.store.activityModel.countDocuments({ type: "price-changed" }), 1);
  assert.equal(await connection.db.collection("listings").countDocuments(), 0);
  for (const name of ["kashano_listings", "kashano_jobs", "kashano_observations"]) {
    assert.doesNotMatch(JSON.stringify(await connection.db.collection(name).find().toArray()), /private-name|09120000000/);
  }
  a.api = { ...api, async fetchLeadDetail(id) {
    await db.state.updateOne({ _id: "feed" }, { $set: { leaseUntil: new Date(0) } });
    return { _id: id, totalPrice: price * 3 };
  } };
  await assert.rejects(refresh(), /lease-lost/);
  assert.equal(await db.store.observationModel.countDocuments(), 7);
  assert.equal((await db.store.listingModel.findOne({ token: "kashano_0" })).pricing.price, price);
  assert.equal((await b.cycle()).status, "complete");
  // Verify a sparse retry, terminal quarantine and recovery after feed revision.
  api.fetchLeadDetail = async id => { throw new FeedError("invalid-json"); };
  const retry = async () => {
    await resume();
    await db.jobs.updateOne({ _id: "1" }, { $set: { due: new Date(0) } });
    return b.cycle();
  };
  assert.equal((await retry()).failed, 1);
  assert.equal((await retry()).failed, 1);
  assert.equal((await db.status()).quarantined, 1);
  rows[1].rooms = 3;
  api.fetchLeadDetail = async id => ({ _id: id, totalPrice: price });
  await resume();
  assert.equal((await b.cycle()).changed, 1);
  assert.equal((await db.status()).quarantined, 0);

  const env = {
    ...process.env, NODE_ENV: "production", MONGODB_URI: "mongodb://127.0.0.1:" + connection.port + "/kashano_trial?replicaSet=trial",
    MONGODB_DB_NAME: "kashano_trial", KASHANO_ENABLED: "true", KASHANO_AUTH_TOKEN: "synthetic",
    KASHANO_PRIVATE_KEY: archive.key.toString("hex"), KASHANO_PRIVATE_DB: archive.database,
    KASHANO_DEV_ID: "synthetic", KASHANO_PRICE_UNIT: "TOMAN", KASHANO_REQUESTS_PER_MINUTE: "60",
  };
  const run = async (...args) => (await promisify(execFile)(process.execPath, args, { env, timeout: 20000 })).stdout;
  const status = await run("kashano/index.js", "status");
  assert.match(status, /"listings":6/);
  assert.match(status, /"withNumber":\d+/);
  assert.match(status, /"lastWriteAt":"[0-9]{4}-/);
  const collection = connection.db.collection("listings");
  await collection.insertMany([
    { token: "1", url: "https://divar.ir/v/1", contentFingerprint: "kept" },
    { token: "test", url: "https://example.invalid/test" },
  ]);
  const migration = "scripts/migrate-listing-sources.js";
  const apply = ["--apply", "--backup-confirmed", "--confirm-database", "kashano_trial"];
  assert.match(await run(migration), /candidates: 1/);
  assert.equal(await collection.countDocuments({ source: { $exists: true } }), 0);
  assert.match(await run(migration, ...apply), /updated: 1/);
  assert.match(await run(migration, ...apply), /candidates: 0/);
  const old = await collection.findOne({ token: "1" });
  assert.equal(old.contentFingerprint, "kept");
  assert.deepEqual(old.source, { provider: "divar", externalId: "1" });
  assert.equal(await collection.countDocuments({ source: { $exists: true } }), 1);

  // Run the real CLI against a synthetic provider, then stop it while idle.
  const stub = "data:text/javascript," + encodeURIComponent(`
    globalThis.fetch = async url => {
      if (url.pathname.endsWith("/last")) return Response.json({state:"SERVICE_STATE_ACTIVE"});
      if (url.pathname.endsWith("/areas")) return Response.json([]);
      if (url.pathname.endsWith("/leads")) return Response.json([{_id:"cli",eType:"APARTMENT",dealType:"ADVANCE_SALE",address:{areaID:167}}]);
      if (url.pathname.endsWith("/cli")) return Response.json({_id:"cli",sizeSubs:45, totalPrice:1000000000});
      throw new Error("unexpected request");
    };
  `);
  await resume();
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  env.KASHANO_HEALTH_PORT = String(port);
  const worker = spawn(process.execPath, ["--import", stub, "kashano/index.js"], { env, timeout: 20000 });
  const exit = once(worker, "exit");
  let output = "";
  worker.stdout.on("data", data => { output += data; });
  worker.stderr.on("data", data => { output += data; });
  try {
    for (let i = 0; i < 100 && !output.includes("kashano.cycle") && worker.exitCode === null; i++) await sleep(100);
    assert.match(output, /"status":"complete"/);
    for (const route of ["health", "ready"]) {
      const result = await fetch("http://127.0.0.1:" + port + "/" + route);
      assert.equal(result.status, 200);
      await result.json();
    }
  } finally {
    worker.kill("SIGTERM");
    await exit;
  }
  assert.equal(worker.exitCode, 0);
  assert.equal(await db.store.listingModel.countDocuments({ token: "kashano_cli" }), 1);
});

test("worker preserves complete encrypted records on mapping errors and isolates old feeds", async t => {
  const connection = await isolatedMongo(t);
  const cfg = { database: "kashano_trial_private", key: Buffer.alloc(32, 7), retentionDays: 30 };
  const db = stagingStore(connection, console, cfg);
  await db.init();
  const privateDb = connection.getClient().db(cfg.database);
  await db.state.updateOne({ _id: "feed" }, { $set: { offset: 450, pageKey: "previous" } });
  await db.jobs.insertOne({ _id: "unfiltered", pending: true, due: new Date(0), seenAt: new Date() });
  await db.jobs.insertOne({ _id: "legacy", feedKey, seenAt: new Date(), due: new Date(Date.now() + 86400000),
    pending: false, saved: true, attempts: 0 });
  const worker = new Worker(db, { batchSize: 5, pages: 2, details: 4, pollMs: 10000,
    refreshMs: 3600000, backlog: 100, currency: "TOMAN", attempts: 2 });
  const make = id => ({ eType: "APARTMENT",
    address: { areaID: 413, city: "تهران", generic: "نارمک جنوبی", aPrivate: "private-street", latitude: 35.1 },
    sizeSubs: 70, age: 1385, rooms: 2, floor: [2], cabinet: "MDF", facilities: ["CLOSET"],
    parking: "NONE", images: ["https://example.invalid/private-image"], videos: [],
    lead: { _id: id, contact: { name: "private-owner", tel1: "09120000000", tel2: "" },
      dType: "SALE_OR_EXCHANGE", price: { total: 22000000000, canExchange: false, rent: null },
      dscr: ["private-body"], bpAccess: { edit: false }, note: "private-note" },
    unknownFutureField: { deep: [null, 0, false, "private-value"] } });
  const summaries = ["new", "other"].map(id => ({ ...make(id), listOnly: true }));
  const otherDetail = make("other");
  otherDetail.lead.price.total = "bad";
  worker.api = { checkFilingStatus: async () => 10, fetchAreas: async () => defaultAreas,
    fetchLeadsList: async () => summaries, fetchLeadDetail: async id => id === "other" ? otherDetail : make(id) };
  const cycle = await worker.cycle();
  assert.equal(cycle.captured, 3);
  assert.equal(cycle.privateOnly, 1);
  assert.equal(cycle.errors["invalid-money"], 1);
  assert.equal((await db.status()).pending, 0);
  assert.equal((await db.status()).feed.feedKey, feedKey);
  const catalog = await kashanoCatalog(connection.db, new URLSearchParams());
  assert.equal(catalog.totals.all, 3);
  assert.equal(catalog.totals.issue, 1);
  assert.equal(catalog.listings.find(row => row.id === "new").coverage.contactNumber, true);
  assert.doesNotMatch(JSON.stringify(catalog), /private-|09120000000|unfiltered|bpAccess|35\.1/);
  assert.equal(await db.records.read("unfiltered", "tester").catch(e => e.message), "private-record-unavailable");
  assert.equal(cycle.pending, 0);
  assert.deepEqual((await db.status()).privateRecords, { summaries: 2, details: 3 });
  assert.equal(await db.store.listingModel.countDocuments(), 2);
  const other = await db.records.read("other", "tester");
  assert.deepEqual(other.summary, summaries[1]);
  assert.deepEqual(other.detail, otherDetail);
  assert.deepEqual((await db.records.read("legacy", "tester")).detail, make("legacy"));
  assert.equal(await privateDb.collection("reads").countDocuments({ actor: "tester" }), 2);
  for (const database of [connection.db, privateDb]) {
    for (const { name } of await database.listCollections().toArray()) {
      assert.doesNotMatch(JSON.stringify(await database.collection(name).find().toArray()), /private-|09120000000/);
    }
  }
  const wrongKey = stagingStore(connection, console, { ...cfg, key: Buffer.alloc(32, 8) });
  await assert.rejects(wrongKey.init(), /private-key/);
  const targeted = async id => {
    await db.state.updateOne({ _id: "feed" }, { $set: { nextPoll: new Date(0) } });
    return worker.cycle(id);
  };
  assert.equal((await targeted("never-discovered")).reason, "active-lead-not-found");
  worker.api.fetchLeadDetail = async id => ({ ...make(id), eType: "VILA" });
  assert.equal((await targeted("unfiltered")).reason, "active-lead-not-found");
  assert.equal((await targeted("other")).errors["outside-feed"], 1);
  assert.deepEqual((await db.records.read("other", "tester")).detail, otherDetail);
  worker.api.fetchLeadDetail = async id => make(id);
  await db.jobs.updateOne({ _id: "other" }, { $set: { attempts: 0, failure: null } });
  const single = await targeted("other");
  assert.equal(single.pages, 0);
  assert.equal(single.captured, 1);
  assert.equal(single.changed, 1);
  assert.equal((await db.store.listingModel.findOne({ token: "kashano_other" })).subcategory, "buy-residential-apartment");
  assert.equal((await worker.cycle("other")).status, "waiting");
  const details = privateDb.collection("details");
  const before = await details.findOne({ _id: "new" });
  const refresh = async () => {
    await db.state.updateOne({ _id: "feed" }, { $set: { nextPoll: new Date(0) } });
    await db.jobs.updateOne({ _id: "new" }, { $set: { due: new Date(0) } });
    return worker.cycle();
  };
  worker.api.fetchLeadDetail = async id => {
    const data = make(id);
    data.lead.contact.tel1 = "";
    return data;
  };
  assert.equal((await refresh()).unchanged, 1);
  assert.equal((await db.records.read("new", "tester")).detail.lead.contact.tel1, "");
  const after = await details.findOne({ _id: "new" });
  assert.notEqual(after.encrypted, before.encrypted);
  worker.api.fetchLeadDetail = async () => make("wrong");
  assert.equal((await refresh()).failed, 1);
  assert.equal((await targeted("new")).reason, "lead-retry-unavailable");
  assert.equal((await details.findOne({ _id: "new" })).encrypted, after.encrypted);
  await details.updateOne({ _id: "legacy" }, { $set: { encrypted: after.encrypted } });
  await assert.rejects(db.records.read("legacy", "tester"), /private-key/);
  await details.updateOne({ _id: "legacy" }, { $set: { expiresAt: new Date(0) } });
  await assert.rejects(db.records.read("legacy", "tester"), /unavailable/);
});

test("the Web admin API returns a single active Kashano record and audits each private read", async t => {
  const connection = await isolatedMongo(t);
  const env = { KASHANO_PRIVATE_KEY: "ab".repeat(32), KASHANO_PRIVATE_DB: "", KASHANO_PRIVATE_RETENTION_DAYS: "0" };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  const db = stagingStore(connection, console, privateSettings(connection.db.databaseName, env));
  await db.init();
  const ready = "a".repeat(24);
  const pending = "b".repeat(24);
  const summary = id => ({ eType: "APARTMENT", sizeSubs: 70, rooms: 2, address: { areaID: 413, city: "تهران" },
    lead: { _id: id, dType: "SALE_OR_EXCHANGE", price: { total: 22000000000, canExchange: false } },
    headers: { authorization: "never-expose" } });
  const contact = { name: "private-name", tel1: "09120000000", tel2: "09120000001",
    visitPerson: "private-visitor", visitTel: "09120000002" };
  const detail = summary(ready);
  Object.assign(detail.address, { aPrivate: "private-street", latitude: 35.72, longitude: 51.49 });
  detail.images = ["http://pics.kashano.ir/fixture.jpg", "", { url: "http://pics.kashano.ir/next.jpg" }];
  detail.lead.contact = { ...contact, unknownKey: "never-expose" };
  detail.lead.dscr = ["private-description"];
  detail.lead.bpAccess = { edit: true };
  const worker = new Worker(db, { batchSize: 5, pages: 2, details: 1, pollMs: 10000,
    refreshMs: 3600000, backlog: 100, currency: "TOMAN", attempts: 2 });
  worker.api = { checkFilingStatus: async () => 10, fetchAreas: async () => defaultAreas,
    fetchLeadsList: async () => [summary(ready), summary(pending)], fetchLeadDetail: async () => detail };
  assert.equal((await worker.cycle()).captured, 1);
  const stored = await connection.db.collection("kashano_private_details").findOne({ _id: ready });
  assert.ok(stored.encrypted);
  assert.equal(stored.expiresAt, null);
  assert.doesNotMatch(JSON.stringify(stored), /private-name|09120000000/);

  const origin = "https://analytics.example.test";
  const expiresAt = new Date(Date.now() + 60000);
  const identity = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, sessionSecret: "test-only-analytics-session-secret",
    client: { async status({ subject }) {
      return { subject, scopes: ["analytics:read", "analytics:admin"], accountStatus: "active", sessionExpiresAt: expiresAt };
    } },
  });
  await identity.repository.createSession({
    digest: identity.digest("demo"), subject: "synthetic-admin", createdAt: new Date(), expiresAt,
  });
  const logs = [];
  const log = (...args) => logs.push(args);
  const server = createAnalyticsServer({
    identityAdapter: identity, store: { mongo: { connection } }, analytics: {}, crawler: {},
    config: { paths: {}, security: { webServiceToken: "test-web-service" } }, logger: { info: log, warn: log, error: log },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const url = base + "/api/admin/kashano";
  const get = id => fetch(id ? url + "/" + id : url, { headers: { origin, cookie: "owj_analytics_session=demo" } });
  const reads = connection.db.collection("kashano_private_reads");
  const catalog = await get();
  assert.equal(catalog.status, 200);
  const catalogPage = await catalog.json();
  assert.doesNotMatch(JSON.stringify(catalogPage), /private-name|09120000000|private-street|never-expose/);
  for (const id of ["%24bad", "a/b", "unseen"]) assert.equal((await get(id)).status, 404);
  assert.equal(await reads.countDocuments(), 0);

  const response = await get(ready);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "same-origin");
  const record = await response.json();
  assert.deepEqual(record.source, { provider: "kashano", externalId: ready });
  assert.equal(record.listing.status, "ready");
  assert.deepEqual(record.detail.lead.contact, contact);
  assert.deepEqual(record.detail.lead.dscr, detail.lead.dscr);
  assert.equal(record.detail.address.aPrivate, "private-street");
  assert.equal(record.detail.lead.price.canExchange, false);
  assert.ok(record.summaryAt && record.detailAt);
  assert.doesNotMatch(JSON.stringify(record), /headers|bpAccess|never-expose|unknownKey|encrypted/);
  const queued = await get(pending);
  assert.equal(queued.status, 200);
  const row = await queued.json();
  assert.equal(row.listing.status, "pending");
  assert.equal(row.summary.lead.price.total, 22000000000);
  assert.equal(row.detail, null);
  assert.doesNotMatch(JSON.stringify(row), /private-name|09120000000|never-expose/);
  for (const id of [ready, pending]) {
    assert.equal(await reads.countDocuments({ actor: "synthetic-admin", externalId: id }), 1);
  }

  await t.test("delegated admin sees the same filtered records and is the audited reader", async () => {
    const admin = "2".repeat(24);
    const headers = marketHeaders(admin);
    const path = base + "/internal/v1/market/admin/kashano";
    const list = await fetch(path, { headers });
    assert.equal(list.status, 200);
    assert.deepEqual(await list.json(), catalogPage);
    const status = await fetch(path + "-status", { headers });
    assert.equal(status.status, 200);
    const report = await status.json();
    assert.equal(report.pending, await db.jobs.countDocuments({ feedKey, pending: true }));
    const check = await fetch(base + "/internal/v1/market/admin/quality?provider=kashano&status=unscored", { headers });
    assert.equal(check.status, 200);
    const inventory = await check.json();
    assert.equal(inventory.total, 2);
    assert.doesNotMatch(JSON.stringify(inventory), /private-name|09120000000|private-street|never-expose/);
    const session = async body => {
      const request = body ? { method: "POST", body: JSON.stringify(body) } : {};
      const response = await fetch(path + "-token", { ...request, headers: { ...headers, "content-type": "application/json" } });
      assert.equal(response.status, 200);
      assert.match(response.headers.get("cache-control"), /no-store/);
      const json = await response.json();
      assert.doesNotMatch(JSON.stringify(json), /never-expose|encrypted|revision/);
      return json.status;
    };
    assert.equal(await session(), "missing");
    assert.equal(await session({ action: "replace", token: "never-expose" }), "pending");
    assert.equal(await session(), "pending");
    assert.equal(await session({ action: "revoke" }), "revoked");
    assert.equal(await session(), "revoked");
    assert.doesNotMatch(JSON.stringify(report), /private-name|09120000000|private-street|never-expose/);
    assert.equal(await reads.countDocuments({ actor: admin }), 0);
    const result = await fetch(path + "/" + ready, { headers });
    assert.equal(result.status, 200);
    assert.match(result.headers.get("cache-control"), /no-store/);
    assert.equal(result.headers.get("access-control-allow-origin"), null);
    assert.deepEqual(await result.json(), record);
    assert.equal(await reads.countDocuments({ actor: admin, externalId: ready }), 1);
  });

  // The pending-only command must not fetch a list page or spend a detail
  // request on a completed poster, even if its next refresh is already due.
  await db.state.updateOne({ _id: "feed" }, { $set: { nextPoll: new Date(0), offset: 120 } });
  await db.jobs.updateOne({ _id: ready }, { $set: { due: new Date(0) } });
  worker.config.pendingOnly = true;
  worker.api.fetchLeadsList = () => assert.fail("unexpected discovery");
  worker.api.fetchLeadDetail = async id => {
    assert.equal(id, pending);
    return { ...summary(id), address: { ...summary(id).address, latitude: 35.72, longitude: 51.49 },
      lead: { ...summary(id).lead, contact } };
  };
  const backfill = await worker.cycle();
  assert.equal(backfill.captured, 1);
  assert.equal(backfill.pages, 0);
  assert.equal(backfill.pending, 0);
  assert.equal((await db.status()).feed.offset, 120);
  assert.deepEqual((await db.status()).contacts, { checked: 2, withName: 2, withNumber: 2 });
  const completed = await (await get(pending)).json();
  assert.equal(completed.listing.status, "ready");
  assert.deepEqual(completed.detail.lead.contact, contact);

  // Verify that the actual worker schema, including the Mongo-generated
  // document ID and neighborhood, can be paged without a migration or recrawl.
  const market = new MongoMarketStore({}, console);
  market.mongo = { connection };
  assert.equal((await market.queryListings({ catalog: { mode: "list" } })).total, 0);
  await activeScores(connection.db, ["kashano_" + ready, "kashano_" + pending]);
  const page = await market.queryListings({ catalog: { mode: "list", region: 8 }, status: "active" });
  assert.equal(page.total, 2);
  const readyRow = page.listings.find(row => row.token === "kashano_" + ready);
  assert.equal(readyRow.imageCount, 2);
  assert.equal(readyRow.pricing.pricePerMeter, Math.round(22000000000 / 70));
  assert.ok(readyRow.firstSeenAt);
  assert.doesNotMatch(JSON.stringify(page), /private-name|09120000000|private-street|never-expose|pics.kashano/);

  await t.test("pool cards load only the cover and resolve later photos by neutral index", async () => {
    const token = "legacy-gallery";
    await connection.db.collection("listings").insertOne({
      token, imageCount: 1, images: [{ url: "https://s100.divarcdn.com/fixture.jpg" },
        { url: "https://s100.divarcdn.com/next.jpg" }],
    });
    const old = (await market.catalogRows([token], { summary: true })).get(token);
    for (const [summary, host] of [[old, "s100.divarcdn.com"], [readyRow, "pics.kashano.ir"]]) {
      assert.equal(summary.images, undefined);
      const card = staffListing(summary, { summary: true, photoBase: "/api/v1/market/catalog" });
      assert.equal(card.imageCount, 2);
      assert.equal(card.images.length, 1);
      assert.equal(card.images[0].url, "/api/v1/market/catalog/" + card.token + "/photos/0");
      assert.doesNotMatch(JSON.stringify(card), /divar|kashano|https?:|private-name/);
      const full = (await market.catalogRows([card.token])).get(card.token);
      assert.equal(staffListing(full).images.length, 2);
      const media = (await market.catalogRows([card.token], { photosOnly: true })).get(card.token);
      assert.equal(media.pricing, undefined);
      const response = { writeHead(status, headers) {
        assert.equal(status, 200);
        assert.equal(headers["Content-Type"], "image/jpeg");
      }, end() {} };
      assert.equal(await catalogPhoto(media, 1, false, connection, "viewer", response, async url => {
        assert.equal(url.href, "https://" + host + "/next.jpg");
        const jpeg = Buffer.from("ffd8ffe000104a4649460001", "hex");
        return new Response(jpeg, { headers: {
          "content-type": host === "pics.kashano.ir" ? "application/octet-stream" : "image/jpeg",
        } });
      }), true);
      assert.equal(await catalogPhoto(media, 2, false, connection, "viewer", response, () => assert.fail()), false);
    }
    assert.equal(await reads.countDocuments({ actor: "viewer", operation: "images" }), 1);
  });

  // The encrypted payload remains present when a job leaves the active feed.
  await db.jobs.updateOne({ _id: ready }, { $set: { dormant: true } });
  assert.equal((await get(ready)).status, 404);
  await db.jobs.updateOne({ _id: ready }, { $set: { dormant: false, failure: "outside-feed" } });
  assert.equal((await get(ready)).status, 404);
  await db.jobs.updateOne({ _id: ready }, { $set: { failure: null, feedKey: "previous" } });
  assert.equal((await get(ready)).status, 404);
  assert.equal(await reads.countDocuments(), 5);
  assert.deepEqual(await db.records.readImages(ready, "staff"), detail.images);
  assert.equal(await reads.countDocuments({ actor: "staff", operation: "images" }), 1);
  assert.doesNotMatch(JSON.stringify(logs), /private-name|09120000000|private-street|never-expose/);
});

test("staff catalog combines both providers, filters Tehran districts and binds actions to the Web session", async t => {
  const connection = await isolatedMongo(t);
  const logger = { info() {}, warn() {}, error() {} };
  const store = new MongoMarketStore({}, logger);
  store.mongo = { connection };
  store.listingEvidenceBatch = undefined;
  store.latestScoredListings = async () => ({ model: { modelId: "fixture" }, listings: [
    { token: "original-divar-id", url: "https://divar.ir/v/original-divar-id", scores: { recommendation: 78 },
      evidence: { comparables: [{ token: "kashano_test-lead" }] } },
    { token: "kashano_test-lead", scores: { recommendation: 79, confidence: 83 } },
  ] });
  store.scoredListingSnapshot = async () => null;
  store.publicListing = async () => null;
  const common = {
    city: "تهران", subcategory: "buy-residential-apartment", lifecycle: { status: "active" },
    amenities: { elevator: true }, contactPhone: "09120000000", contact: { name: "test-owner" },
  };
  const divar = {
    ...common, _id: new mongoose.Types.ObjectId(), token: "original-divar-id",
    source: { provider: "divar", externalId: "original-divar-id" },
    title: "آپارتمان ونک | دیوار", neighborhood: "ونک", crawlPartition: { area: { municipalDistricts: [3] } },
    url: "https://divar.ir/v/original-divar-id", images: [{ url: "https://s100.divarcdn.com/photo.jpg" }],
    property: { area: 90, rooms: 2 }, pricing: { currency: "TOMAN", price: 18000000000 },
    lastSeenAt: new Date("2026-01-02T00:00:00Z"),
  };
  const kashano = {
    ...common, _id: new mongoose.Types.ObjectId(), token: "kashano_test-lead",
    source: { provider: "kashano", externalId: "test-lead" },
    title: "آپارتمان پیروزی | کاشانو", neighborhood: "پیروزی", description: "https://www.kashano.ir/leads/test-lead",
    property: { area: 70, rooms: 2 }, pricing: { currency: "TOMAN", price: 11000000000 },
    lastSeenAt: new Date("2026-01-03T00:00:00Z"),
  };
  const divarId = "p_" + divar._id;
  const kashanoId = "p_" + kashano._id;
  await connection.db.collection("listings").insertOne(divar);
  await connection.db.collection("kashano_listings").insertMany([
    kashano, { ...kashano, _id: new mongoose.Types.ObjectId(), token: "kashano_dormant",
      source: { provider: "kashano", externalId: "dormant" } },
  ]);
  const job = { feedKey, saved: true, failure: null, facts: { kashanoAreaId: 585 }, coverage: { images: 1, contactNumber: true } };
  await connection.db.collection("kashano_jobs").insertMany([
    { ...job, _id: "test-lead", dormant: false }, { ...job, _id: "dormant", dormant: true },
  ]);

  await activeScores(connection.db, [divar.token, kashano.token]);
  const origin = "https://analytics.example.test";
  const expiresAt = new Date(Date.now() + 300000);
  const subjects = { staff: "1".repeat(24), admin: "2".repeat(24), billing: "3".repeat(24) };
  const grants = {
    [subjects.staff]: ["analytics:read"], [subjects.admin]: ["analytics:read", "analytics:admin"],
    [subjects.billing]: ["analytics:catalog"],
  };
  const matches = [{ id: "4".repeat(24), name: "مشتری نمونه", score: 90, evidencePercent: 80, reasons: ["area"] }];
  const forwarded = [];
  const client = new WebIdentityClient({
    exchangeUrl: "https://web.example.test/analytics/exchange",
    statusUrl: "https://web.example.test/analytics/identity/status", serviceToken: "synthetic",
    fetchImpl: async (url, options) => {
      const body = JSON.parse(options.body);
      if (url.endsWith("/identity/status")) return Response.json({
        version: 1, subject: body.subject, accountStatus: "active", scopes: grants[body.subject],
        authorizationCheckedAt: new Date(), sessionExpiresAt: expiresAt,
      });
      forwarded.push(body);
      if (url.endsWith("/customer-matches")) return Response.json({ version: 1, matches, truncated: false });
      if (url.endsWith("/listing-assignments")) return Response.json({
        version: 1, listings: (body.tokens ?? [body.token]).map(token => ({ token, assignedToMe: true, assignees: [] })),
      });
      throw new Error("Unexpected Web request");
    },
  });
  const identity = new AnalyticsIdentityAdapter({
    enabled: true, dashboardOrigin: origin, sessionSecret: "test-only-combined-catalog-session-secret",
    webAuthorizeUrl: "https://web.example.test/analytics/authorize", client,
  });
  for (const [role, subject] of Object.entries(subjects)) {
    await identity.repository.createSession({ digest: identity.digest(role), subject, createdAt: new Date(), expiresAt });
  }
  const mapCalls = [];
  const server = createAnalyticsServer({
    identityAdapter: identity, store, logger, analytics: {}, crawler: {},
    config: { paths: {}, security: { webServiceToken: "test-web-service" }, neshanServiceKey: "test-only" },
    neshanFetch: async url => {
      mapCalls.push(url);
      if (url.pathname === "/v1/nearby") {
        const layer = url.searchParams.get("layer");
        return Response.json({ layerPoints: { nearestPoints: [{
          name: layer === "metro_entrance" ? "مترو" : "اتوبوس", poiHash: layer,
          location: { latitude: 35.721, longitude: 51.492 }, distance: 300,
        }] } });
      }
      return Response.json({ routes: [{ legs: [{ distance: { value: 380 }, duration: { value: 280 } }] }] });
    },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const request = (path, role = "staff", body) => fetch(base + path, {
    headers: { origin, cookie: "owj_analytics_session=" + role, "content-type": "application/json" },
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
  const get = async (path, role) => {
    const response = await request("/api/catalog" + path, role);
    assert.equal(response.status, 200, path);
    return response.json();
  };
  const assertNeutral = payload => assert.doesNotMatch(JSON.stringify(payload),
    /"source"|"externalId"|divar|kashano|دیوار|کاشانو|https?:|test-lead|contactPhone|09120000000|test-owner/i);

  assert.equal((await request("/api/catalog", "unknown")).status, 401);
  assert.equal((await request("/api/catalog?region=23")).status, 400);
  assert.equal((await request("/api/catalog/" + kashano.token)).status, 404);
  assert.equal((await request("/api/catalog/kashano_dormant", "admin")).status, 404);
  const first = await get("?status=active&limit=1");
  const second = await get("?status=active&limit=1&offset=1");
  assert.equal(first.total, 2);
  assert.equal(second.total, 2);
  assert.equal(first.hasMore, true);
  assert.equal(second.hasMore, false);
  assert.deepEqual(first.listings.map(row => row.token), [kashanoId]);
  assert.deepEqual(second.listings.map(row => row.token), [divarId]);
  assertNeutral([first, second]);
  for (const id of [divarId, kashanoId]) {
    const detail = await get("/" + id);
    assert.equal(detail.token, id);
    assert.equal(detail.images[0].url, "/api/catalog/" + id + "/photos/0");
    assertNeutral(detail);
  }
  const admin = await get("?status=active", "admin");
  assert.deepEqual(admin.listings.map(row => row.source), [{ provider: "kashano" }, { provider: "divar" }]);
  for (const [file, regionNumber] of [[divar, 3], [kashano, 14]]) {
    const filter = "?status=active&provider=" + file.source.provider;
    for (const path of ["", "/districts", "/facets"]) {
      assert.equal((await request("/api/catalog" + path + filter, "staff")).status, 403);
    }
    const selected = await get(filter + "&limit=1", "admin");
    assert.equal(selected.total, 1);
    assert.equal(selected.hasMore, false);
    assert.deepEqual(selected.listings.map(row => row.token), [file.token]);
    assert.deepEqual((await get("/facets" + filter, "admin")).districts, [file.neighborhood]);
    const map = await get("/districts" + filter, "admin");
    assert.equal(map.total, 1);
    assert.deepEqual(map.regions.filter(row => row.count).map(({region, count}) => ({region, count})), [{ region: regionNumber, count: 1 }]);
    assert.equal((await get(filter + "&region=14", "admin")).total, regionNumber === 14 ? 1 : 0);
  }
  for (const value of ["", "other", "divar&provider=kashano"]) {
    assert.equal((await request("/api/catalog?provider=" + value, "admin")).status, 400);
  }
  assert.deepEqual((await get("/" + kashano.token, "admin")).source, { provider: "kashano" });
  assert.doesNotMatch(JSON.stringify(admin), /contactPhone|09120000000|test-owner/);
  const personal = await get("?status=active", "billing");
  assert.equal(personal.total, 2);
  assertNeutral(personal);
  const facets = await get("/facets");
  assert.deepEqual(facets.districts.sort(), ["ونک", "پیروزی"].sort());
  assert.equal(facets.bounds.minArea, 70);
  const districts = await get("/districts?status=active");
  assert.equal(districts.total, 2);
  assert.equal(districts.regions.length, 22);
  assert.deepEqual(districts.regions.filter(row => row.count > 0).map(({region, count}) => ({region, count})),
    [{ region: 3, count: 1 }, { region: 14, count: 1 }]);
  assert.equal(districts.summary.averageScore, 78.5);
  assert.equal(districts.summary.averagePrice, 14500000000);
  assert.equal(districts.summary.averageArea, 80);
  assert.equal(districts.regions[2].averagePricePerMeter, 200000000);
  assert.equal(districts.regions[13].averageScore, 79);
  assert.equal(districts.regions[13].withElevator, 1);
  const region = await get("?region=14&minArea=60&amenity=elevator");
  assert.equal(region.total, 1);
  assert.deepEqual(region.listings.map(row => row.token), [kashanoId]);
  assert.equal((await get("?region=14&minArea=80")).total, 0);
  assert.equal((await get("/districts?minArea=80")).regions.find(row => row.region === 14).count, 0);
  assert.equal((await get("?region=3&district=" + encodeURIComponent("ونک"))).total, 1);

  const internal = base + "/internal/v1/listings/" + kashanoId;
  assert.equal((await fetch(internal)).status, 401);
  const saved = await fetch(internal, { headers: { authorization: "Bearer test-web-service" } });
  assert.equal(saved.status, 200);
  const snapshot = await saved.json();
  assert.deepEqual(snapshot.source, { provider: "kashano" });
  assert.equal(snapshot.assignmentKey, kashanoId);
  assert.ok(snapshot.imageCount >= 1);
  assertNeutral({ ...snapshot, source: undefined });
  const serviceHeaders = { authorization: "Bearer test-web-service", "content-type": "application/json" };
  const divarSnapshot = await (await fetch(base + "/internal/v1/listings/" + divarId, { headers: serviceHeaders })).json();
  assert.equal(divarSnapshot.assignmentKey, divar.token);
  assert.equal(divarSnapshot.source.provider, "divar");
  const batch = await (await fetch(base + "/internal/v1/listing-photos", {
    method: "POST", headers: serviceHeaders, body: JSON.stringify({ tokens: [kashanoId, divarId] }),
  })).json();
  assert.equal(batch.listings.length, 2);
  assert.ok(batch.listings.every(row => row.imageCount > 0 && !row.images.length));
  const combined = await (await fetch(base + "/internal/v1/listings?catalog=combined", { headers: serviceHeaders })).json();
  assert.deepEqual(combined.listings.map(row => row.token), [kashanoId, divar.token]);
  assert.ok(combined.listings.every(row => !row.source && !row.images.length));
  assert.equal(snapshot.token, kashanoId);
  assert.equal(snapshot.pricing.price, 11000000000);

  assert.equal((await request("/score-details/" + divarId, "unknown")).status, 401);
  const scores = await request("/score-details/" + divarId);
  assert.equal(scores.status, 200);
  const score = await scores.json();
  assertNeutral(score);
  assert.equal(score.listing.token, divarId);
  assert.equal(score.listing.scores.recommendation, 78);
  assert.equal(score.listing.evidence.comparables[0].token, kashanoId);
  const secondScore = await request("/score-details/" + kashanoId);
  assert.equal(secondScore.status, 200);
  const kashanoScore = await secondScore.json();
  assertNeutral(kashanoScore);
  assert.equal(kashanoScore.listing.token, kashanoId);
  assert.equal(kashanoScore.listing.scores.recommendation, 79);

  const matchPath = "/" + kashanoId + "/matches?subject=" + subjects.admin;
  assert.equal((await request("/api/catalog" + matchPath, "billing")).status, 403);
  assert.equal(forwarded.length, 0);
  assert.deepEqual((await get(matchPath)).matches, matches);
  assert.equal(forwarded.length, 1);
  assert.equal(forwarded[0].subject, subjects.staff);
  assert.equal(forwarded[0].listing.property.area, 70);
  assert.equal(forwarded[0].listing.neighborhood, "پیروزی");
  assertNeutral(forwarded[0].listing);

  for (const [token, expected] of [[divarId, divar.token], [kashanoId, kashanoId]]) {
    const result = await request("/listing-assignments/assign", "staff", { token, subject: subjects.admin });
    assert.equal(result.status, 200);
    assert.equal(forwarded.at(-1).subject, subjects.staff);
    assert.equal(forwarded.at(-1).token, expected);
    const assigned = await result.json();
    assert.equal(assigned.listings[0].token, token);
    assert.equal(assigned.listings[0].assignedToMe, true);
  }
  const summary = await request("/listing-assignments/summary", "staff", { tokens: [divarId, kashanoId] });
  assert.equal(summary.status, 200);
  assert.deepEqual(forwarded.at(-1).tokens, [divar.token, kashanoId]);
  assert.deepEqual((await summary.json()).listings.map(row => row.token), [divarId, kashanoId]);

  const market = base + "/internal/v1/market";
  const staffHeaders = marketHeaders(subjects.staff);
  const delegated = (path, headers = staffHeaders) => fetch(market + path, { headers });
  const catalog = async (path, headers) => {
    const response = await delegated("/catalog" + path, headers);
    assert.equal(response.status, 200, path);
    return response.json();
  };

  await t.test("delegated catalog requires a Web session reference and rechecks access to privileged routes", async () => {
    assert.equal((await request("/internal/v1/market/catalog", "admin")).status, 401);
    assert.equal((await delegated("/catalog", { authorization: staffHeaders.authorization })).status, 401);
    assert.equal((await delegated("/catalog?region=23")).status, 400);
    assert.equal((await delegated("/catalog/" + kashano.token)).status, 404);
    const spoofed = { ...staffHeaders, "x-owj-role": "superadmin", "x-owj-scopes": "analytics:admin" };
    for (const path of ["/admin/kashano", "/admin/kashano/test-lead"]) {
      assert.equal((await delegated(path, spoofed)).status, 403);
    }
    assert.equal(await connection.db.collection("kashano_private_reads").countDocuments(), 0);
    const billingHeaders = marketHeaders(subjects.billing);
    assertNeutral(await catalog("?status=active", billingHeaders));
    const calls = forwarded.length;
    assert.equal((await delegated("/catalog" + matchPath, billingHeaders)).status, 403);
    assert.equal(forwarded.length, calls);
    assert.deepEqual((await catalog(matchPath)).matches, matches);
    assert.equal(forwarded.length, calls + 1);
    assert.equal(forwarded.at(-1).subject, subjects.staff);
    assert.equal(forwarded.at(-1).authorizationEstablishedAt, staffHeaders["x-owj-authorization-established-at"]);
    assert.deepEqual(forwarded.at(-1).listing, forwarded[0].listing);
  });

  await t.test("delegated catalog preserves combined pages, region counts, filters, details and photo paths", async () => {
    const withInternalPhotos = listing => ({
      ...listing,
      images: listing.images.map(({ url, thumbnailUrl, ...photo }) => ({
        ...photo, url: url.replace("/api/catalog/", "/internal/v1/market/catalog/"),
        thumbnailUrl: thumbnailUrl.replace("/api/catalog/", "/internal/v1/market/catalog/"),
      })),
    });
    for (const [query, expected] of [
      ["?status=active&limit=1", first], ["?status=active&limit=1&offset=1", second],
      ["?region=14&minArea=60&amenity=elevator", region],
    ]) {
      const page = await catalog(query);
      assertNeutral(page);
      assert.ok(Number.isFinite(Date.parse(page.generatedAt)));
      assert.deepEqual(page, { ...expected, generatedAt: page.generatedAt, listings: expected.listings.map(withInternalPhotos) });
    }
    assert.deepEqual(await catalog("/facets"), facets);
    assert.deepEqual(await catalog("/districts?status=active"), districts);
    for (const id of [divarId, kashanoId]) {
      const detail = await catalog("/" + id);
      assertNeutral(detail);
      assert.deepEqual(detail, withInternalPhotos(await get("/" + id)));
    }
    const privileged = await catalog("?status=active", marketHeaders(subjects.admin));
    assert.deepEqual(privileged.listings, admin.listings.map(withInternalPhotos));
  });

  await t.test("delegated history reads the right collections and omits provider and contact data", async () => {
    for (const [listing, id, activities, observations] of [
      [divar, divarId, store.activityModel.collection.name, store.observationModel.collection.name],
      [kashano, kashanoId, "kashano_activities", "kashano_observations"],
    ]) {
      const { token, lastSeenAt: observedAt, pricing: { price } } = listing;
      const metadata = { token, observedAt, source: listing.source, contactPhone: listing.contactPhone };
      await connection.db.collection(activities).insertOne({
        ...metadata, type: "price-changed", basis: "public-observation", price, previousPrice: price + 100,
      });
      await connection.db.collection(observations).insertOne({ ...metadata, eventType: "changed", snapshot: listing });
      const history = await catalog("/" + id + "/history");
      assertNeutral(history);
      assert.deepEqual(history, {
        schemaVersion: "1.0.0", token: id,
        events: [{ observedAt: observedAt.toISOString(), type: "price-changed", basis: "public-observation",
          price, previousPrice: price + 100 }],
        observations: [{ observedAt: observedAt.toISOString(), type: "changed", status: "active",
          price, pricePerMeter: null, deposit: null, rent: null, publication: { at: null } }],
      });
    }
    assert.equal((await delegated("/catalog/" + kashano.token + "/history")).status, 404);
    assert.equal((await delegated("/catalog/kashano_dormant/history", marketHeaders(subjects.admin))).status, 404);
  });

  await t.test("shared map audits legacy reads and saves walking routes only for authorized active listings", async t => {
    const env = { KASHANO_PRIVATE_KEY: "cd".repeat(32), KASHANO_PRIVATE_DB: "", KASHANO_PRIVATE_RETENTION_DAYS: "0" };
    for (const [key, value] of Object.entries(env)) {
      const previous = process.env[key];
      process.env[key] = value;
      t.after(() => {
        if (previous === undefined) delete process.env[key];
        else process.env[key] = previous;
      });
    }
    const { db } = connection;
    const records = privateRecords(connection, privateSettings(db.databaseName, env));
    const reads = db.collection("kashano_private_reads");
    const coordinates = { latitude: 35.718612, longitude: 51.493161 };
    await records.saveDetail("test-lead", {
      lead: { _id: "test-lead", contact: { name: "test-owner", tel1: "09120000000" } },
      cabinet: "MDF", viewMaterial: "SANG", facilities: ["LOBI"],
      address: { ...coordinates, areaID: 585, aPrivate: "private-street" },
    }, new Date(), "mock");
    const refresh = (id, subject = subjects.admin) => fetch(market + "/listings/" + id + "/nearby-places", {
      method: "POST", headers: { ...marketHeaders(subject), "content-type": "application/json" }, body: "{}",
    });
    assert.equal((await refresh(kashanoId, subjects.staff)).status, 403);
    assert.equal((await refresh("kashano_dormant")).status, 404);
    assert.equal((await refresh(divarId)).status, 400);
    assert.equal(mapCalls.length, 0);
    assert.equal((await catalog("?limit=1")).listings[0].coordinates, undefined);
    assert.equal(await reads.countDocuments(), 0);
    const detail = await catalog("/" + kashanoId);
    assertNeutral(detail);
    assert.deepEqual(detail.coordinates, { latitude: 35.719, longitude: 51.493, accuracy: "approximate" });
    assert.doesNotMatch(JSON.stringify(detail), /35\.718612|51\.493161|private-street/);
    assert.equal(await reads.countDocuments({ operation: "map", actor: subjects.staff }), 1);
    await db.collection("listings").updateOne({ _id: divar._id }, {
      $set: { coordinates: { latitude: 35.72, longitude: 51.49 } },
    });
    for (const [collection, row, id, point] of [
      ["kashano_listings", kashano, kashanoId, "35.719,51.493"],
      ["listings", divar, divarId, "35.72,51.49"],
    ]) {
      for (const token of [id, row.token]) {
        mapCalls.length = 0;
        const response = await refresh(token);
        assert.equal(response.status, 200);
        const payload = await response.json();
        assert.deepEqual(Object.keys(payload), ["nearbyPlaces"]);
        assert.equal(payload.nearbyPlaces.length, 2);
        assert.equal(mapCalls.length, 4);
        assert.ok(mapCalls.every(url => (url.searchParams.get("location") || url.searchParams.get("origin")) === point));
      }
      const stored = await db.collection(collection).findOne({ _id: row._id });
      assert.equal(stored.nearbyPlaces[0].routeDurationSeconds, 280);
      const saved = await catalog("/" + id);
      assertNeutral(saved);
      assert.equal(saved.nearbyPlaces[0].routeDistanceMeters, 380);
      assert.equal(saved.nearbyPlaces[1].routeMode, "pedestrian");
    }
    assert.equal(store.getListing(kashano.token), null);
    const stale = (await store.catalogRows([kashanoId])).get(kashanoId);
    await db.collection("kashano_listings").updateOne({ _id: kashano._id }, { $set: { coordinates: detail.coordinates } });
    assert.equal(await store.updateNearbyPlaces(kashano.token, [], stale), null);
    const audited = await reads.countDocuments();
    assert.equal((await catalog("?limit=1")).listings[0].coordinates, undefined);
    assert.equal((await catalog("/" + kashanoId)).nearbyPlaces.length, 2);
    assert.equal(await reads.countDocuments(), audited);
    await t.test("only Web service assignment reads can load private owner details", async () => {
      const path = token => "/internal/v1/listings/" + token + "/assignment-owner";
      const owner = token => fetch(base + path(token), { headers: serviceHeaders });
      assert.equal((await request(path(kashanoId), "admin")).status, 401);
      assert.equal((await delegated("/catalog/" + kashanoId + "/assignment-owner")).status, 404);
      assert.equal((await owner(kashano.token)).status, 404);
      const response = await owner(kashanoId);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("access-control-allow-origin"), null);
      assert.deepEqual(await response.json(), { token: kashanoId, owner: { name: "test-owner", phone: "09120000000" } });
      assert.equal(await reads.countDocuments({ actor: "web-service", externalId: "test-lead", operation: "assignment-owner" }), 1);
      for (const token of [divarId, divar.token]) {
        assert.deepEqual(await (await owner(token)).json(), { token, owner: { name: null, phone: "09120000000" } });
      }
      assert.doesNotMatch(JSON.stringify(snapshot), /09120000000|test-owner/);
      const draft = await (await fetch(base + "/internal/v1/listings/" + kashanoId + "?assignment=1", { headers: serviceHeaders })).json();
      assert.equal(draft.propertyDetails.facade, "سنگ");
      assert.equal(draft.propertyDetails.cabinetMaterial, "ام‌دی‌اف");
      assert.equal(draft.amenities.lobby, true);
      assert.doesNotMatch(JSON.stringify(draft), /09120000000|test-owner|private-street/);
      assert.equal(await reads.countDocuments({ operation: "assignment-facts" }), 1);
    });
  });
});

test("pool eligibility precedes pagination, scenarios, district reports and facets", async t => {
  const { db } = await isolatedMongo(t);
  const { catalogQuery, scenarioRows, scoringRows } = await import("../src/storage/combinedCatalog.js");
  const shared = { property: { area: 60, rooms: 0 }, pricing: { price: 6000000000 }, lastSeenAt: new Date(),
    contactPhone: "09120000000", crawlPartition: { area: { municipalDistricts: [4, 8] } } };
  const divar = db.collection("listings");
  await divar.insertMany([
    { ...shared, token: "scored", neighborhood: "a" },
    { ...shared, token: "without", neighborhood: "b", contactPhone: null },
    { ...shared, token: "malformed", neighborhood: "c", contactPhone: "private" },
    { ...shared, token: "unscored", neighborhood: "d" },
    { ...shared, token: "oldModel", neighborhood: "e" },
    { ...shared, token: "history", neighborhood: "f", quality: { outcome: "history-only" } },
  ]);
  const lead = id => ({ token: "kashano_" + id, source: { provider: "kashano", externalId: id },
    neighborhood: id, quality: { outcome: "scoring-ready" }, property: { area: 100 }, pricing: { price: 11000000000 } });
  await db.collection("kashano_listings").insertMany(["one", "two", "three"].map(lead));
  await db.collection("kashano_jobs").insertMany(["one", "two", "three"].map(id => ({
    _id: id, feedKey, saved: true, facts: { kashanoAreaId: 413 }, coverage: { contactNumber: id !== "two" },
  })));
  await activeScores(db, ["scored", "without", "malformed", "kashano_one", "kashano_two", "history"]);
  await db.collection("listingscores").insertOne({ token: "oldModel", modelId: "old", recommendation: 80, confidence: 78 });
  const query = (mode, extra = {}) => catalogQuery(db, "listings", {
    catalog: { mode, ...extra }, filter: {}, maxTimeMS: 3000, offset: 0, limit: 1, sortBy: { token: 1 },
  });
  const page = await query("list");
  assert.equal(page.total, 2);
  assert.equal(page.listings.length, 1);
  assert.doesNotMatch(JSON.stringify(page), /contactPhone|09120000000/);
  assert.deepEqual((await query("facets")).districts, ["a", "one"]);
  const report = await query("districts");
  assert.equal(report.total, 2);
  assert.equal(report.regions[7].count, 2);
  assert.equal(report.regions[3].count, 1);
  assert.equal(report.summary.averageRooms, 0);
  assert.equal(report.summary.averagePricePerMeter, 105000000);
  assert.equal((await query("list", { scoreCriteria: { recommendation: { $gte: 80 } } })).total, 1);
  const scenario = await query("districts", { rankedTokens: ["scored", "kashano_one"], scenarioScores: [0, 100] });
  assert.equal(scenario.summary.averageScore, 50);
  const rows = await scenarioRows(db, "listings", { property: 1, contactPhone: 1 }, {}).toArray();
  assert.ok(rows.every(row => !Object.hasOwn(row,"contactPhone")));
  assert.ok(!rows.some(row => ["without", "kashano_two", "history"].includes(row.token)));
  const documents = [];
  for await (const row of scoringRows(db, "listings")) documents.push(row);
  assert.equal(documents.length, 9);
  assert.doesNotMatch(JSON.stringify(documents), /contactPhone|09120000000|coverage/);
});

test("market quality audits both feeds before pool eligibility, keeps private fields out and pages filtered results", async t => {
  const { db } = await isolatedMongo(t);
  const { marketQuality } = await import("../src/api/marketQuality.js");
  const { catalogQuery } = await import("../src/storage/combinedCatalog.js");
  const read = (query = "", excluded) => marketQuality(db, new URLSearchParams(query), excluded);
  const tokens = result => result.rows.map(row => row.token).sort();
  const seen = new Date("2026-01-03T00:00:00Z");
  const contactPhone = "09120000000";
  const details = {
    lastSeenAt: seen, subcategory: "buy-residential-apartment", neighborhood: "ونک",
    coordinates: { latitude: 35.72, longitude: 51.49 }, property: { area: 90 }, pricing: { price: 18000000000 },
    contact: { name: "private-name" }, description: "private-address",
  };
  await db.collection("listings").insertMany([
    { ...details, token: "ready", contactPhone },
    { ...details, token: "noPhone", source: { provider: "divar" } },
    { ...details, token: "noScore", contactPhone },
    { ...details, token: "neither", contactPhone: "invalid-phone" },
    { ...details, token: "history", contactPhone, quality: { outcome: "history-only",
      outcomeReasons: ["unsupported-category", "private diagnostic"] } },
  ]);
  const leads = ["ready", "noPhone", "noScore", "neither", "dormant"];
  await db.collection("kashano_listings").insertMany(leads.map(id => ({
    ...details, token: "kashano_" + id, source: { provider: "kashano", externalId: id },
  })));
  await db.collection("kashano_jobs").insertMany([
    ...leads.map(id => ({ _id: id, feedKey, saved: true, dormant: id === "dormant",
      coverage: { contactNumber: ["ready", "noScore", "dormant"].includes(id) }, privateRecord: "private-archive" })),
    { _id: "queued", feedKey, seenAt: seen, pending: true, facts: { neighborhood: "نارمک", area: 81, price: 12000000000 } },
    { _id: "failed", feedKey, seenAt: seen, pending: false, saved: false, failure: "id-mismatch",
      coverage: { contactNumber: true } },
    { _id: "retired", feedKey: "old", seenAt: seen, pending: true },
  ]);
  await activeScores(db, ["ready", "noPhone", "history", "kashano_ready", "kashano_noPhone", "kashano_dormant"]);
  await db.collection("listingscores").insertMany([
    { token: "neither", modelId: "old", recommendation: 99, confidence: 83 },
    { token: "kashano_neither", modelId: "fixture", recommendation: 91, confidence: null },
  ]);
  await db.collection("crawlruns").insertOne({ startedAt: seen, status: "failed", snapshot: {
    discovered: 9, successful: 8, failed: 1, httpWarnings: { 410: 2, [contactPhone]: 1 },
    error: "private diagnostic " + contactPhone } });
  await db.collection("kashano_runs").insertOne({ startedAt: new Date(+seen + 1000), status: "partial",
    discovered: 7, captured: 5, failed: 1, errors: { "id-mismatch": 1 }, raw: "private-response" });
  await db.collection("trainingruns").insertOne({ startedAt: new Date(+seen + 2000), status: "completed",
    sourceListingCount: 10, acceptedCount: 6, rejectedCount: 4,
    metrics: { cleaning: { rejectionCounts: { "listing-removed": 4 } } } });
  await db.collection("kashano_state").insertOne({ _id: "feed", feedKey, status: "partial", failed: 1, heartbeat: seen });
  await db.collection("servicestates").insertOne({ key: "crawler", updatedAt: seen,
    crawl: { status: "running", processed: 8, failed: 1, error: "private diagnostic" } });
  await db.collection("scoring_activity").insertOne({ _id: "latest", status: "running",
    trigger: "kashano-listings-changed", updatedAt: seen, artifact: "private-snapshot" });

  const report = await read();
  assert.equal(report.total, 12);
  assert.equal(new Set(tokens(report)).size, 12);
  assert.doesNotMatch(JSON.stringify(report), /09120000000|contactPhone|private[- ]|invalid-phone|coordinates|kashano_retired/);
  const stats = result => [...result.providers].sort((a, b) => a.provider.localeCompare(b.provider));
  assert.deepEqual(stats(report), [
    { provider: "divar", total: 5, scored: 3, withPhone: 3, eligible: 1, failed: 1, average: 79, confidence: 83, risk: 9 },
    { provider: "kashano", total: 7, scored: 3, withPhone: 4, eligible: 1, failed: 1, average: 82, confidence: 83, risk: 9 },
  ]);
  assert.deepEqual(report.logs.map(r => [r.source, r.input, r.saved, r.failed, r.error]), [
    ["scorer", 10, 6, 4, null], ["kashano", 7, 5, 1, "id-mismatch"], ["divar", 9, 8, 1, "request-failed"],
  ]);
  assert.equal(report.live.divar.error, "request-failed");
  assert.deepEqual(report.logs[0].reasons, [{ reason: "listing-removed", count: 4 }]);
  assert.deepEqual(report.logs[2].reasons, [{ reason: "http-410", count: 2 }]);
  assert.equal(report.live.kashano.pending, 1);
  assert.equal(report.live.kashano.failed, 1);
  assert.equal(report.live.scorer.trigger, "kashano-listings-changed");
  const row = token => report.rows.find(r => r.token === token);
  assert.equal(row("kashano_queued").canOpen, false);
  assert.equal(row("kashano_queued").area, 81);
  assert.ok(row("kashano_queued").reasons.includes("pending-detail"));
  assert.deepEqual(row("kashano_failed").reasons, ["id-mismatch"]);
  assert.equal(row("kashano_failed").phone, true);
  assert.equal(row("kashano_failed").canOpen, false);
  assert.ok(row("kashano_dormant").reasons.includes("outside-feed"));
  assert.deepEqual(row("noScore").reasons, ["awaiting-score"]);
  assert.deepEqual(row("kashano_noPhone").reasons, ["no-phone"]);
  assert.equal(row("kashano_ready").score.recommendation, 81);
  assert.equal(row("neither").score, null);
  const eligible = await read("status=eligible");
  const pool = await catalogQuery(db, "listings", {
    catalog: { mode: "list" }, filter: {}, offset: 0, limit: 25, maxTimeMS: 3000, sortBy: { token: 1 },
  });
  assert.deepEqual(tokens(eligible), ["kashano_ready", "ready"]);
  assert.deepEqual(tokens(eligible), pool.listings.map(item => item.token).sort());
  assert.deepEqual(tokens(await read("status=eligible", ["ready"])), ["kashano_ready"]);
  assert.deepEqual(tokens(await read("status=both")), ["kashano_neither", "kashano_queued", "neither"]);
  assert.deepEqual(tokens(await read("status=failed")), ["history", "kashano_failed"]);
  assert.equal((await read("status=issues")).total, 10);
  assert.equal((await read("status=scored")).total, 6);
  assert.equal((await read("status=unscored")).total, 6);
  assert.deepEqual(tokens(await read("provider=divar&status=no-phone")), ["neither", "noPhone"]);
  assert.deepEqual(tokens(await read("provider=kashano&q=نارمک")), ["kashano_queued"]);
  assert.equal((await read("q=.*")).total, 0);
  await assert.rejects(read("page=0"), { status: 400 });

  // The totals in the provider cards stay global while the rows are filtered and paged.
  await db.collection("listings").insertMany(Array.from({ length: 26 }, (_, i) => ({
    ...details, token: "batch" + String(i).padStart(2, "0"), title: "sample.batch",
  })));
  const query = "provider=divar&status=both&q=sample.batch";
  const first = await read(query);
  const second = await read(query + "&page=2");
  assert.equal(first.total, 26);
  assert.equal(first.rows.length, 25);
  assert.equal(second.total, 26);
  assert.deepEqual(tokens(second), ["batch25"]);
  assert.equal(stats(second)[0].total, 31);
  assert.deepEqual(stats(first), stats(second));
  await db.collection("modelversions").updateOne({ modelId: "fixture" }, { $set: { status: "archived" } });
  const retired = await read("status=eligible");
  assert.equal(retired.model, null);
  assert.equal(retired.total, 0);
  assert.ok(retired.providers.every(row => row.scored === 0 && row.average === null));
});

test("manual SIM sessions only enrich current scored personal listings and reserve nine slots per Tehran day", async t => {
  await isolatedMongo(t);
  const { DivarAccount } = await import("../src/models/divarAccount.js");
  const { ContactEnrichmentWorker } = await import("../src/collector/contactEnrichmentWorker.js");
  const {
    accountOverview, initiateAccountOnboarding, lookupContactWithPool, manualVerifyOtp, poolAvailable, removeAccount,
  } = await import("../src/collector/divarPoolManager.js");
  const logger = { info() {}, warn() {}, error() {} };
  const store = new MongoMarketStore({}, logger);
  const phone = "09120000000";
  const tokenKey = Buffer.alloc(32, 4).toString("base64");
  let now = new Date("2026-12-30T20:20:00Z");
  const clock = () => now;
  const calls = [];
  const fetchImpl = async (url, opts) => {
    if (url.endsWith("consume")) {
      assert.equal(JSON.parse(opts.body).userInputCode, "123456");
      return Response.json({ status: "OK" }, { headers: { "set-cookie": "sAccessToken=demo-access-token; HttpOnly" } });
    }
    if (url.endsWith("open-initiate-page")) return Response.json({ page: { widget_list:
      ["pre_auth_session_id", "device_id"].map(key => ({
        widget_type: "I_HIDDEN_ROW", data: { string_field: { key, default: "demo" } },
      })),
    } });
    assert.equal(opts.headers.authorization, "Basic demo-access-token");
    calls.push(url.split("/").at(-1));
    return Response.json({ widget_list: [{ data: { value: "+989120000000" } }] });
  };
  async function manualLogin() {
    await initiateAccountOnboarding(phone, { tokenKey, fetchImpl, now });
    assert.equal((await accountOverview(now)).accounts[0].status, "pending_verification");
    assert.equal(await poolAvailable(tokenKey, now), false);
    await manualVerifyOtp(phone, "۱۲۳۴۵۶", { tokenKey, fetchImpl, clock });
    assert.equal(await poolAvailable(tokenKey, now), true);
  }
  await manualLogin();
  const raw = await DivarAccount.collection.findOne({ phone });
  assert.ok(raw.token && !raw.pendingAuth);
  assert.doesNotMatch(JSON.stringify(raw), /demo-access-token|123456/);
  const docs = ["withoutScore", "missingConfidence", "expiredScore", "history", "eligible"].map((token, i) => ({
    token, source: { provider: "divar", externalId: token }, lifecycle: { status: "active" },
    ...(token === "history" && { quality: { outcome: "history-only" } }),
    advertiserType: "personal", lastSeenAt: new Date(+now - i),
  }));
  await store.listingModel.collection.insertMany(docs);
  await store.modelVersionModel.collection.insertOne({ kind: "batch-price", status: "active", modelId: "current" });
  await store.listingScoreModel.collection.insertMany([
    { token: "expiredScore", modelId: "old", recommendation: 91, confidence: 90 },
    { token: "missingConfidence", modelId: "current", recommendation: 85 },
    { token: "history", modelId: "current", recommendation: 85, confidence: 90 },
    { token: "eligible", modelId: "current", recommendation: 0, confidence: 89 },
  ]);
  const worker = new ContactEnrichmentWorker({ store, tokenKey, logger, fetchImpl, clock });
  await Promise.all([worker.once(), worker.once()]);
  assert.deepEqual(calls, ["eligible"]);
  const saved = await store.listingModel.findOne({ token: "eligible" }).select({ contactPhone: 1 }).lean();
  assert.equal(saved.contactPhone, phone);
  assert.ok(!(await store.listingModel.findOne({ token: "eligible" }).lean()).contactPhone);
  await removeAccount(phone);
  assert.deepEqual((await accountOverview(now)).accounts, []);
  now = new Date("2026-12-30T20:23:00Z");
  await manualLogin();
  assert.equal((await accountOverview(now)).stats.remaining, 8);
  await assert.rejects(lookupContactWithPool("offline", {
    tokenKey, now, fetchImpl: async () => { throw new Error("offline"); },
  }), /offline/);
  const requests = Array.from({ length: 16 }, (_, index) =>
    lookupContactWithPool("listing-" + index, { tokenKey, fetchImpl, now }));
  const results = await Promise.all(requests);
  assert.equal(results.filter(result => result.phone).length, 7);
  assert.equal(calls.length, 8);
  const overview = await accountOverview(now);
  assert.equal(overview.accounts[0].status, "exhausted");
  assert.equal(overview.stats.dailyLookups, 9);
  assert.equal(overview.stats.remaining, 0);
  now = new Date("2026-12-30T20:30:01Z");
  assert.equal(await poolAvailable(tokenKey, now), false);
  assert.equal((await accountOverview(now)).accounts[0].status, "expired");
  assert.equal(await worker.once(), false);
  assert.ok(!(await DivarAccount.collection.findOne({ phone })).token);
  await manualLogin();
  assert.equal((await accountOverview(now)).stats.remaining, 9);
  assert.equal((await accountOverview(now)).accounts[0].totalLookups, 9);
  now = new Date(+now + 61_000);
  await initiateAccountOnboarding(phone, { tokenKey, fetchImpl, now });
  now = new Date(+now + 301_000);
  await assert.rejects(manualVerifyOtp(phone, "123456", { tokenKey, fetchImpl, clock }), /NO_PENDING_SESSION/);
  assert.equal(await worker.once(), false);
  const expired = await DivarAccount.collection.findOne({ phone });
  assert.equal(expired.status, "expired");
  assert.ok(!expired.pendingAuth && !expired.sessionId && !expired.token);
});
