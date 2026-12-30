import { assignmentPropertyFacts } from "./propertyFacts.js";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { FeedError, leadId } from "./identity.js";
import { kashanoMapPoint } from "./mapPoint.js";

export function privateSettings(primary, env) {
  const database = env.KASHANO_PRIVATE_DB || primary;
  if (database !== primary && (!/^kashano_[a-z0-9_]*private$/.test(database) || database.length > 63)) {
    throw new Error("KASHANO_PRIVATE_DB must be blank or a kashano_*private database");
  }
  if (!/^[a-f0-9]{64}$/i.test(env.KASHANO_PRIVATE_KEY ?? "")) {
    throw new Error("KASHANO_PRIVATE_KEY must be 32 random bytes encoded as 64 hex characters");
  }
  const retentionDays = Number(env.KASHANO_PRIVATE_RETENTION_DAYS || 0);
  if (!Number.isSafeInteger(retentionDays) || retentionDays < 0 || retentionDays > 365) {
    throw new Error("Invalid KASHANO_PRIVATE_RETENTION_DAYS (expected 0..365)");
  }
  return { database, key: Buffer.from(env.KASHANO_PRIVATE_KEY, "hex"), retentionDays };
}

// Use the worker's MongoClient so the original response, normalized listing
// and lease check commit together. Older separate databases keep their names.
export function privateRecords(connection, config) {
  const { database, key, retentionDays } = config;
  const db = connection.getClient().db(database);
  const prefix = database === connection.db.databaseName ? "kashano_private_" : "";
  const summaries = db.collection(prefix + "summaries");
  const details = db.collection(prefix + "details");
  const metadata = db.collection(prefix + "metadata");
  const reads = db.collection(prefix + "reads");
  const validAt = now => ({ $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] });
  const aad = (kind, id) => Buffer.from(JSON.stringify(["kashano", 1, database, kind, id]));

  function seal(kind, id, value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(aad(kind, id));
    const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
  }

  function open(kind, row) {
    try {
      const bytes = Buffer.from(row.encrypted, "base64");
      const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      cipher.setAAD(aad(kind, row._id));
      cipher.setAuthTag(bytes.subarray(12, 28));
      return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8"));
    } catch {
      throw new FeedError("private-key-or-record-invalid");
    }
  }

  function operation(kind, id, data, now, runId) {
    if (leadId(data) !== id) throw new FeedError("id-mismatch");
    return { filter: { _id: id }, update: { $set: {
      encrypted: seal(kind, id, data), fetchedAt: now, runId,
      expiresAt: retentionDays ? new Date(+now + retentionDays * 86400000) : null,
    } }, upsert: true };
  }

  return {
    async init() {
      // Refuse to overwrite records after an accidental key change.
      const marker = await metadata.findOneAndUpdate({ _id: "key" },
        { $setOnInsert: { encrypted: seal("metadata", "key", true) } },
        { upsert: true, returnDocument: "after", includeResultMetadata: false });
      open("metadata", marker);
      for (const collection of [summaries, details, reads]) {
        await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      }
      await details.createIndex({ fetchedAt: -1 });
    },
    async saveSummaries(rows, now, runId, session) {
      const ops = Array.from(rows, ([id, row]) => ({
        updateOne: operation("summary", id, row, now, runId),
      }));
      if (ops.length) await summaries.bulkWrite(ops, { session });
    },
    async saveDetail(id, data, now, runId, session) {
      const { filter, update } = operation("detail", id, data, now, runId);
      await details.updateOne(filter, update, { upsert: true, session });
    },
    async counts() {
      const filter = validAt(new Date());
      return { summaries: await summaries.countDocuments(filter), details: await details.countDocuments(filter) };
    },
    async readMapPoint(id, actor) {
      // Older normalized listings have no map point. Read a single active
      // record on demand, subject to the same expiry and audit as photos.
      const now = new Date();
      const detail = await details.findOne({ ...validAt(now), _id: id }, { projection: { encrypted: 1 }, maxTimeMS: 2000 });
      if (!detail) return null;
      const point = kashanoMapPoint(open("detail", detail).address);
      await reads.insertOne({ actor, externalId: id, operation: "map", at: now, expiresAt: new Date(+now + 30 * 86400000) });
      return point;
    },
    async readAssignmentFacts(id, actor) {
      const now = new Date();
      const detail = await details.findOne({ ...validAt(now), _id: id }, { projection: { encrypted: 1 }, maxTimeMS: 2000 });
      if (!detail) return null;
      const fields = assignmentPropertyFacts(open("detail", detail));
      await reads.insertOne({ actor, externalId: id, operation: "assignment-facts", at: now, expiresAt: new Date(+now + 30 * 86400000) });
      return fields;
    },
    async readOwnerContacts(id, actor) {
      const now = new Date();
      const detail = await details.findOne({ ...validAt(now), _id: id }, { projection: { encrypted: 1 }, maxTimeMS: 2000 });
      if (!detail) return [];
      const { lead, contact } = open("detail", detail);
      await reads.insertOne({ actor, externalId: id, operation: "assignment-owner", at: now, expiresAt: new Date(+now + 30 * 86400000) });
      return [lead?.contact, contact].filter(Boolean).map(({ name, tel1, tel2 }) => ({ name, tel1, tel2 }));
    },
    async readImages(id, actor) {
      // Staff photo requests do not need a summary or the full admin response.
      const now = new Date();
      const detail = await details.findOne({ ...validAt(now), _id: id }, { projection: { encrypted: 1 }, maxTimeMS: 2000 });
      if (!detail) return [];
      const images = open("detail", detail).images;
      await reads.insertOne({ actor, externalId: id, operation: "images", at: now, expiresAt: new Date(+now + 30 * 86400000) });
      return Array.isArray(images) ? images : [];
    },
    async read(id, actor, { allowMissing = false } = {}) {
      const now = new Date();
      const valid = validAt(now);
      const detail = await details.findOne(id ? { ...valid, _id: id } : valid, { sort: { fetchedAt: -1 } });
      const target = id ?? detail?._id;
      const summary = target && await summaries.findOne({ ...valid, _id: target });
      if (!detail && !summary && !allowMissing) throw new FeedError("private-record-unavailable");
      const result = {
        source: { provider: "kashano", externalId: target },
        summaryAt: summary?.fetchedAt, summary: summary ? open("summary", summary) : null,
        detailAt: detail?.fetchedAt, detail: detail ? open("detail", detail) : null,
      };
      await reads.insertOne({ actor, externalId: target, at: now, expiresAt: new Date(+now + 30 * 86400000) });
      return result;
    },
  };
}
