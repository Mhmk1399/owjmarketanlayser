import test from "node:test";
import assert from "node:assert/strict";
import { settings } from "../kashano/config.js";
import { feedKey } from "../kashano/feed.js";
import { mapDetail } from "../kashano/mapper.js";
import { prepareScores, scoreOptions } from "../kashano/prepareScores.js";
import { _publicListingHelpers } from "../src/collector/publicListing.js";

const at = new Date("2026-03-03T08:12:00Z");
function fixture() {
  const job = { _id: "abc", privateCapturedAt: at, fetchedAt: at, revision: "first",
    facts: { type: "apartment", deal: "SALE_OR_EXCHANGE", kashanoAreaId: 167 } };
  const detail = {
    lead: { _id: "abc", price: { total: 15000000000 }, contact: { name: "private-name", tel1: "09120000000" } },
    address: { areaID: 167, latitude: 35.75535, longitude: 51.47753, aPrivate: "private-address" },
    sizeSubs: 100, rooms: 2,
  };
  const record = { source: { provider: "kashano", externalId: job._id }, detailAt: at, detail };
  const row = { ...mapDetail(job, { ...detail, address: { areaID: 167 } }, null, { currency: "TOMAN" }, at),
    _id: "listing" };
  const writes = [];
  const session = {};
  const db = {
    records: { async read(id, user, options) {
      assert.equal(id, job._id);
      assert.equal(options.allowMissing, true);
      assert.ok(user);
      return record;
    } },
    jobs: {
      find(filter) {
        assert.deepEqual(filter, { feedKey, saved: true, dormant: { $ne: true }, failure: null, scoringPreparedAt: null });
        return { sort() { return this; }, limit(n) { assert.equal(n, 100); return this; },
          async toArray() { return writes.length ? [] : [job]; } };
      },
      async updateOne(guard, change) {
        assert.equal(guard.scoringPreparedAt, null);
        assert.equal(guard.privateCapturedAt, at);
        assert.equal(guard.revision, job.revision);
        assert.ok(change.$set.scoringPreparedAt instanceof Date);
        writes.push(change.$set);
        return { matchedCount: 1 };
      },
    },
    connection: {
      db: { collection(name) { assert.equal(name, "kashano_listings"); return db.listings; } },
      async transaction(fn) {
        try { await fn(session); } catch (error) { writes.length = 0; throw error; }
      },
    },
    listings: {
      async findOne(filter) {
        assert.deepEqual(filter, { token: "kashano_abc", "source.provider": "kashano",
          "source.externalId": "abc", "lifecycle.status": "active" });
        return row;
      },
      async updateOne(guard, change, options) {
        assert.equal(guard.contentFingerprint, row.contentFingerprint);
        assert.equal(guard["lifecycle.detailFetchedAt"], row.lifecycle.detailFetchedAt);
        assert.equal(options.session, session);
        writes.push(change.$set);
        return { matchedCount: 1 };
      },
    },
    state: { async updateOne(guard, change, options) {
      assert.equal(guard._id, "feed");
      assert.equal(options.session, session);
      writes.push(change.$max);
      return { matchedCount: 1 };
    } },
  };
  return { db, row, job, record, writes };
}

test("score preparation accepts an archive key without provider credentials and rejects unbounded batches", () => {
  const env = { MONGODB_URI: "mongodb://localhost", MONGODB_DB_NAME: "owj_analytics" };
  assert.throws(() => settings(env, "prepare-scores"), /KASHANO_PRIVATE_KEY/);
  assert.ok(settings({ ...env, KASHANO_PRIVATE_KEY: "a".repeat(64) }, "prepare-scores").privateStore);
  assert.deepEqual(scoreOptions(["--dry-run", "--limit=40"]), { dryRun: true, limit: 40 });
  for (const arg of ["--limit=0", "--limit=5000", "--dryrun", "once"]) assert.throws(() => scoreOptions([arg]));
});

test("reclassifies an archived lead, preserves public content and only publishes the rounded point", async () => {
  const { db, row, record, writes } = fixture();
  const original = structuredClone(record);
  assert.equal(row.quality.outcome, "history-only");
  const dry = await prepareScores(db, { dryRun: true });
  assert.equal(dry.scoringReady, 1);
  assert.deepEqual(writes, []);
  const report = await prepareScores(db);
  assert.equal(report.prepared, 1);
  assert.equal(report.scoringReady, 1);
  const [job, patch, feed] = writes;
  assert.equal(job.coverage.contactNumber, true);
  assert.equal(job["facts.kashanoAreaId"], 167);
  assert.ok(feed.lastScoringChangeAt instanceof Date);
  assert.deepEqual(Object.keys(patch).sort(), ["contentFingerprint", "coordinates", "extraction", "quality"]);
  assert.equal(patch.coordinates.latitude, 35.755);
  assert.equal(patch.coordinates.longitude, 51.478);
  assert.equal(patch.quality.outcome, "scoring-ready");
  assert.ok(patch.extraction.presentFields.includes("coordinates.latitude"));
  assert.equal(patch.contentFingerprint, _publicListingHelpers.fingerprintFor({ ...row, ...patch }));
  assert.notEqual(patch.contentFingerprint, row.contentFingerprint);
  assert.doesNotMatch(JSON.stringify({ writes, report }), /private-name|private-address|09120000000|35\.75535/);
  assert.deepEqual(record, original);
  assert.equal((await prepareScores(db)).checked, 0);
});

test("unavailable, stale, unapproved and mismatched private records never update normalized content", async () => {
  for (const edit of [
    record => { record.detail = null; },
    record => { record.detailAt = new Date(0); },
    record => { record.detail.address.areaID = 999999999; },
    record => { record.detail.lead._id = "foreign"; },
    (_, row) => { row.lifecycle.detailFetchedAt = new Date(0); },
  ]) {
    const { db, record, row, writes } = fixture();
    edit(record, row);
    assert.equal((await prepareScores(db)).prepared, 0);
    assert.equal(writes.length, 1);
    assert.deepEqual(Object.keys(writes[0]), ["scoringPreparedAt"]);
    assert.equal((await prepareScores(db)).checked, 0);
  }
  const { db, writes } = fixture();
  db.records.read = async () => { throw new Error("private-key-or-record-invalid"); };
  await assert.rejects(prepareScores(db), /private-key-or-record-invalid/);
  assert.deepEqual(writes, []);
});

test("job or listing compare-and-set conflict rolls back the marker and leaves the record eligible", async () => {
  for (const target of ["jobs", "listings"]) {
    const { db, writes } = fixture();
    db[target].updateOne = async () => ({ matchedCount: 0 });
    assert.equal((await prepareScores(db)).conflicts, 1);
    assert.deepEqual(writes, []);
  }
});
