import mongoose from "mongoose";
import { config } from "../src/config.js";
import { Listing } from "../src/models/listing.js";
import { validateAnalyticsDatabaseTarget } from "../src/storage/analyticsDatabasePlan.js";
import { assertIdentity, divarSource } from "../src/collector/listingSource.js";
import { getDivarToken } from "../src/utils/divarUrl.js";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const database = validateAnalyticsDatabaseTarget(process.env.MONGODB_DB_NAME);
if (!config.mongoUri) throw new Error("Missing MONGODB_URI");
if (apply && (!args.includes("--backup-confirmed") || !args.includes("--confirm-database") ||
    args[args.indexOf("--confirm-database") + 1] !== database)) {
  throw new Error("Apply requires --backup-confirmed and --confirm-database NAME");
}

async function scan(write) {
  const count = { existing: 0, unverified: 0, conflicts: 0, candidates: 0, updated: 0 };
  const ops = [];
  const flush = async () => {
    if (!ops.length) return;
    const result = await Listing.collection.bulkWrite(ops, { ordered: true });
    count.updated += result.modifiedCount;
    ops.length = 0;
  };
  const rows = Listing.find({}, { token: 1, source: 1, url: 1 }).lean().cursor({ batchSize: 250 });
  for await (const row of rows) {
    if (row.source != null) {
      try { assertIdentity(row); count.existing++; }
      catch { count.conflicts++; }
      continue;
    }
    if (typeof row.token !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(row.token) || row.token.startsWith("kashano_")) { count.conflicts++; continue; }
    if (!/^https?:\/\//i.test(row.url) || getDivarToken(row.url) !== row.token) { count.unverified++; continue; }
    const source = divarSource(row.token);
    count.candidates++;
    if (write) {
      ops.push({ updateOne: { filter: { _id: row._id, source: null, token: row.token, url: row.url },
        update: { $set: { source } } } });
      if (ops.length >= 250) await flush();
    }
  }
  await flush();
  return count;
}

try {
  await mongoose.connect(config.mongoUri, { dbName: database, autoCreate: false, autoIndex: false,
    maxPoolSize: 2, serverSelectionTimeoutMS: 10000 });
  const plan = await scan(false);
  console.log({ database, apply, plan });
  if (apply) {
    if (plan.conflicts) throw new Error("Resolve source conflicts before applying");
    const [keys, options] = Listing.schema.indexes().find(([, opt]) => opt.name === "listing_source_identity");
    await Listing.collection.createIndex(keys, options);
    const result = await scan(true);
    console.log({ database, result });
    if (result.candidates !== result.updated || result.conflicts) process.exitCode = 2;
  }
} finally {
  await mongoose.disconnect();
}
