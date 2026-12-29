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
import { AnalyticsIdentityAdapter } from "../src/security/analyticsIdentityAdapter.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";
import { MongoMarketStore } from "../src/storage/mongoMarketStore.js";
import { privateSettings } from "../src/kashano/privateRecords.js";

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
  detail.address.aPrivate = "private-street";
  detail.images = ["http://pics.kashano.ir/fixture.jpg"];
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
    client: { async status() {
      return { scopes: ["analytics:admin"], accountStatus: "active", sessionExpiresAt: expiresAt };
    } },
  });
  await identity.repository.createSession({
    digest: identity.digest("demo"), subject: "synthetic-admin", createdAt: new Date(), expiresAt,
  });
  const logs = [];
  const log = (...args) => logs.push(args);
  const server = createAnalyticsServer({
    identityAdapter: identity, store: { mongo: { connection } }, analytics: {}, crawler: {},
    config: { paths: {}, security: {} }, logger: { info: log, warn: log, error: log },
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port + "/api/admin/kashano";
  const get = id => fetch(id ? url + "/" + id : url, { headers: { origin, cookie: "owj_analytics_session=demo" } });
  const reads = connection.db.collection("kashano_private_reads");
  const catalog = await get();
  assert.equal(catalog.status, 200);
  assert.doesNotMatch(await catalog.text(), /private-name|09120000000|private-street|never-expose/);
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

  // The pending-only command must not fetch a list page or spend a detail
  // request on a completed poster, even if its next refresh is already due.
  await db.state.updateOne({ _id: "feed" }, { $set: { nextPoll: new Date(0), offset: 120 } });
  await db.jobs.updateOne({ _id: ready }, { $set: { due: new Date(0) } });
  worker.config.pendingOnly = true;
  worker.api.fetchLeadsList = () => assert.fail("unexpected discovery");
  worker.api.fetchLeadDetail = async id => {
    assert.equal(id, pending);
    return { ...summary(id), lead: { ...summary(id).lead, contact } };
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
  const page = await market.queryListings({ catalog: { mode: "list", region: 8 }, status: "active" });
  assert.equal(page.total, 2);
  assert.equal(page.listings.find(row => row.token === "kashano_" + ready).imageCount, 1);
  assert.doesNotMatch(JSON.stringify(page), /private-name|09120000000|private-street|never-expose|pics.kashano/);

  // The encrypted payload remains present when a job leaves the active feed.
  await db.jobs.updateOne({ _id: ready }, { $set: { dormant: true } });
  assert.equal((await get(ready)).status, 404);
  await db.jobs.updateOne({ _id: ready }, { $set: { dormant: false, failure: "outside-feed" } });
  assert.equal((await get(ready)).status, 404);
  await db.jobs.updateOne({ _id: ready }, { $set: { failure: null, feedKey: "previous" } });
  assert.equal((await get(ready)).status, 404);
  assert.equal(await reads.countDocuments(), 3);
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
    { token: "original-divar-id", url: "https://divar.ir/v/original-divar-id", scores: { recommendation: 78 } },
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
  const job = { feedKey, saved: true, failure: null, facts: { kashanoAreaId: 585 }, coverage: { images: 1 } };
  await connection.db.collection("kashano_jobs").insertMany([
    { ...job, _id: "test-lead", dormant: false }, { ...job, _id: "dormant", dormant: true },
  ]);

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
  const server = createAnalyticsServer({
    identityAdapter: identity, store, logger, analytics: {}, crawler: {},
    config: { paths: {}, security: { webServiceToken: "test-web-service" } },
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
  assert.deepEqual(districts.regions.filter(row => row.count > 0),
    [{ region: 3, count: 1 }, { region: 14, count: 1 }]);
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
  assertNeutral(snapshot);
  assert.equal(snapshot.token, kashanoId);
  assert.equal(snapshot.pricing.price, 11000000000);

  assert.equal((await request("/score-details/" + divarId, "unknown")).status, 401);
  const scores = await request("/score-details/" + divarId);
  assert.equal(scores.status, 200);
  const score = await scores.json();
  assertNeutral(score);
  assert.equal(score.listing.token, divarId);
  assert.equal(score.listing.scores.recommendation, 78);
  assert.equal((await request("/score-details/" + kashanoId)).status, 404);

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
});
