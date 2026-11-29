import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { listingSchema } from "../src/models/listing.js";
import { redactContactText } from "../src/collector/publicListing.js";

const { MongoClient } = mongoose.mongo;
const require = createRequire(import.meta.url);
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const preview = path.join(process.env.LOCALAPPDATA, "OwjLocalPreview");
const statusFile = path.join(preview, "runtime", "public-catalog-mirror-status.json");
const sourceDatabase = "owj_market_analytics";
const previewDatabase = "owj_analytics_e2e";
const mirrorId = "divar-listings-v1";
const day = 24 * 60 * 60 * 1000;
const batchSize = 220;
const report = { pid: process.pid, startedAt: new Date() };

function status(fields) {
  Object.assign(report, fields, { checkedAt: new Date() });
  fs.writeFileSync(statusFile + ".next", JSON.stringify(report, null, 2));
  fs.renameSync(statusFile + ".next", statusFile);
}

function failure(code) {
  return Object.assign(new Error(code), { code });
}

function safeErrorCode(error) {
  const code = String(error?.codeName || error?.code || error?.name || "Error");
  return /^[A-Za-z0-9_ -]{1,80}$/.test(code) ? code : "Error";
}

// Mongo projects schema leaf paths so unrelated fields in historical documents stay at the source.
function publicProjection(schema, prefix = "") {
  const projection = {};
  schema.eachPath((key, type) => {
    const name = prefix + key;
    if (type.schema) Object.assign(projection, publicProjection(type.schema, name + "."));
    else projection[name] = 1;
  });
  return projection;
}

const projection = publicProjection(listingSchema);

function publicListing(row) {
  if (row._id?._bsontype !== "ObjectId" || !/^[A-Za-z0-9_-]+$/.test(row.token) || !row.title) {
    throw failure("unexpected-listing-shape");
  }
  row.title = redactContactText(row.title);
  if (row.description) row.description = redactContactText(row.description);
  if (row.advertiserSignals?.businessDisplayName) {
    row.advertiserSignals.businessDisplayName = redactContactText(row.advertiserSignals.businessDisplayName);
  }
  return row;
}

async function replicate(source, target) {
  const src = source.collection("listings");
  const dst = target.collection("listings");
  const ledger = target.collection("publicCatalogMirrorIds");
  const metadata = target.collection("publicCatalogMirrorState");
  let state = await metadata.findOne({ _id: mirrorId });
  if (!state) {
    const localRows = await dst.find({}, { projection: { _id: 1 } }).toArray();
    const protectedIds = localRows.map(row => String(row._id));
    await metadata.insertOne({ _id: mirrorId, protectedIds });
    state = { protectedIds };
  }
  const protectedIds = new Set(state.protectedIds);

  async function writeBatch(rows) {
    const accepted = rows.map(publicListing).filter(row => !protectedIds.has(String(row._id)));
    if (!accepted.length) return;
    // The unique token and primary key must both match to update a listing.
    await dst.bulkWrite(accepted.map(row => ({
      replaceOne: { filter: { _id: row._id, token: row.token }, replacement: row, upsert: true },
    })), { ordered: false });
    await ledger.bulkWrite(accepted.map(row => ({
      updateOne: { filter: { _id: row._id }, update: { $setOnInsert: { token: row.token } }, upsert: true },
    })), { ordered: false });
  }

  async function removeManaged(id) {
    if (!id || protectedIds.has(String(id))) return;
    const owned = await ledger.findOne({ _id: id });
    if (!owned) return;
    await dst.deleteOne({ _id: id, token: owned.token });
    await ledger.deleteOne({ _id: id });
  }

  async function snapshot() {
    const hello = await source.command({ hello: 1 });
    const startAt = hello.operationTime || hello.$clusterTime?.clusterTime;
    const seen = new Set();
    const buffer = [];
    status({ mode: "initializing", synced: 0, error: null });
    const cursor = src.find({}, { projection, batchSize }).sort({ _id: -1 });
    for await (const row of cursor) {
      seen.add(String(row._id));
      buffer.push(row);
      if (buffer.length === batchSize) {
        await writeBatch(buffer.splice(0));
        status({ synced: seen.size });
      }
    }
    await writeBatch(buffer);
    // Only inspect orphaned records after completing the source scan.
    for await (const owned of ledger.find({}, { projection: { _id: 1 } })) {
      if (seen.has(String(owned._id))) continue;
      const stillPresent = await src.findOne({ _id: owned._id }, { projection: { _id: 1 } });
      if (!stillPresent) await removeManaged(owned._id);
    }
    const snapshotAt = new Date();
    await metadata.updateOne({ _id: mirrorId }, {
      $set: { startAt, snapshotAt, incrementalSince: hello.localTime || snapshotAt },
      $unset: { resume: 1 },
    });
    state = await metadata.findOne({ _id: mirrorId });
    status({ mode: "snapshot-complete", synced: seen.size, lastSnapshot: snapshotAt, error: null });
  }

  async function poll() {
    // Standalone MongoDB has no change streams. Reconcile older removals and edits hourly in that mode.
    const hour = 60 * 60 * 1000;
    while (Date.now() - state.snapshotAt.getTime() < hour) {
      const now = new Date();
      const from = new Date((state.incrementalSince || state.snapshotAt).getTime() - 120000);
      const buffer = [];
      for await (const row of src.find({ lastSeenAt: { $gte: from } }, { projection, batchSize })) {
        buffer.push(row);
        if (buffer.length === batchSize) await writeBatch(buffer.splice(0));
      }
      await writeBatch(buffer);
      await metadata.updateOne({ _id: mirrorId }, { $set: { incrementalSince: now } });
      state.incrementalSince = now;
      status({ mode: "polling", lastCheck: now, error: null });
      await sleep(60000);
    }
    await snapshot();
  }

  if (!state.snapshotAt || Date.now() - state.snapshotAt.getTime() >= day) {
    await snapshot();
  } else {
    status({ mode: "resuming", synced: await ledger.estimatedDocumentCount(), lastSnapshot: state.snapshotAt, error: null });
  }

  const position = state.resume ? { resumeAfter: state.resume } : { startAtOperationTime: state.startAt };
  const changes = src.watch([{ $project: { operationType: 1, documentKey: 1 } }], {
    ...position, maxAwaitTimeMS: 3000,
  });
  let lastCheckpoint = 0;
  try {
    while (Date.now() - state.snapshotAt.getTime() < day) {
      const change = await changes.tryNext();
      if (change) {
        if (["insert", "replace", "update"].includes(change.operationType)) {
          const id = change.documentKey._id;
          const row = await src.findOne({ _id: id }, { projection });
          if (row) await writeBatch([row]);
          else await removeManaged(id);
        } else if (change.operationType === "delete") {
          await removeManaged(change.documentKey._id);
        } else {
          throw failure("stream-rebuild");
        }
      }
      // Checkpoint only after applying a change. Replaying after a restart is idempotent.
      if (changes.resumeToken && (change || Date.now() - lastCheckpoint >= 30000)) {
        const now = new Date();
        await metadata.updateOne({ _id: mirrorId }, {
          $set: { resume: changes.resumeToken, incrementalSince: now },
        });
        lastCheckpoint = now.getTime();
        status({ mode: "streaming", lastCheck: now, error: null });
      }
    }
  } catch (error) {
    if (error.code === 286 || error.code === "stream-rebuild" || error.codeName === "ChangeStreamHistoryLost") {
      await snapshot();
    } else if ([13, 59, 115, 40573, 8000].includes(error.code)) {
      await poll();
    } else {
      throw error;
    }
  } finally {
    await changes.close().catch(() => {});
  }
}

async function runSession() {
  const remote = dotenv.parse(fs.readFileSync(path.join(repo, ".env")));
  const local = require(path.join(preview, "settings.cjs")).envFor("analytics");
  const source = new MongoClient(remote.MONGODB_URI, {
    appName: "owj-public-catalog-reader", maxPoolSize: 2, compressors: ["zlib"], serverSelectionTimeoutMS: 15000,
  });
  const target = new MongoClient(local.MONGODB_URI, {
    appName: "owj-public-catalog-preview", maxPoolSize: 3, serverSelectionTimeoutMS: 4000,
  });
  const hosts = target.options.hosts || [];
  if (!hosts.length || !hosts.every(host => host.host === "127.0.0.1" && host.port === 28117)
      || local.MONGODB_DB_NAME !== previewDatabase || (remote.MONGODB_DB_NAME || sourceDatabase) !== sourceDatabase) {
    throw failure("unexpected-database-target");
  }
  try {
    await target.connect();
    await source.connect();
    await replicate(source.db(sourceDatabase), target.db(previewDatabase));
  } finally {
    await Promise.allSettled([source.close(), target.close()]);
  }
}

const lock = net.createServer(socket => socket.end());
lock.once("error", error => process.exit(error.code === "EADDRINUSE" ? 0 : 1));
lock.listen(28278, "127.0.0.1", async () => {
  let failures = 0;
  for (;;) {
    try {
      await runSession();
      failures = 0;
    } catch (error) {
      failures++;
      status({ mode: "retrying", error: safeErrorCode(error), retryCount: failures });
      await sleep(Math.min(120000, 5000 * 2 ** Math.min(failures - 1, 5)));
    }
  }
});
