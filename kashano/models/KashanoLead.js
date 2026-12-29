import { Listing } from "../../src/models/listing.js";
import { ListingObservation } from "../../src/models/listingObservation.js";
import { ListingActivity } from "../../src/models/listingActivity.js";
import { MongoMarketStore } from "../../src/storage/mongoMarketStore.js";
import { privateRecords } from "../../src/kashano/privateRecords.js";
import { feedKey } from "../feed.js";

// The Kashano tab shares the Analytics DB. Keep raw contacts out of public
// listing queries, activity diffs and buyer notifications.
export function stagingStore(connection, logger, privateConfig) {
  const records = privateConfig ? privateRecords(connection, privateConfig) : null;
  const clone = (model, collection) => {
    const schema = model.schema.clone();
    if (model === Listing) {
      schema.clearIndexes();
      schema.remove(["contactPhone", "contactFetchedAt"]);
      for (const [keys, options] of model.schema.indexes()) {
        if (options.unique) schema.index(keys, options);
      }
    }
    return connection.models[collection] || connection.model(collection, schema, collection);
  };
  const store = new MongoMarketStore({}, logger, {
    listingModel: clone(Listing, "kashano_listings"),
    activityModel: clone(ListingActivity, "kashano_activities"),
    observationModel: clone(ListingObservation, "kashano_observations"),
    listingCacheLimit: 0, reconcileCrawlerState: false, processRole: "kashano",
  });
  const state = connection.db.collection("kashano_state");
  const jobs = connection.db.collection("kashano_jobs");
  const runs = connection.db.collection("kashano_runs");
  return {
    connection, state, jobs, runs, store, records,
    async init() {
      const hello = await connection.db.command({ hello: 1 });
      if (!hello.setName && hello.msg !== "isdbgrid") throw new Error("replica-set-required");
      await records?.init();
      for (const model of [store.listingModel, store.activityModel, store.observationModel]) {
        await model.createIndexes();
      }
      await jobs.createIndex({ feedKey: 1, due: 1, _id: 1 });
      await jobs.createIndex({ feedKey: 1, pending: 1, due: 1, _id: 1 });
      await runs.createIndex({ endedAt: 1 }, { expireAfterSeconds: 30 * 86400 });
      await state.updateOne({ _id: "feed" }, { $setOnInsert: {
        offset: 0, leaseUntil: new Date(0), nextPoll: new Date(0), nextRequest: new Date(0),
      } }, { upsert: true }).catch(error => {
        if (error.code !== 11000) throw error; // first boot with competing replicas
      });
    },
    async status() {
      const feed = await state.findOne({ _id: "feed" }, { projection: { owner: 0, privateCursor: 0, pending: 0 } });
      const oldest = await jobs.findOne({ feedKey, due: { $lte: new Date() } }, { sort: { due: 1 }, projection: { due: 1 } });
      const [contacts] = await jobs.aggregate([
        { $match: { feedKey, dormant: { $ne: true }, failure: { $ne: "outside-feed" },
          privateCapturedAt: { $type: "date" } } },
        { $group: { _id: null, checked: { $sum: 1 },
          withName: { $sum: { $cond: ["$coverage.contactName", 1, 0] } },
          withNumber: { $sum: { $cond: ["$coverage.contactNumber", 1, 0] } },
        } },
        { $project: { _id: 0 } },
      ], { maxTimeMS: 5000 }).toArray();
      return {
        privateRecords: records ? await records.counts() : null,
        contacts: contacts ?? { checked: 0, withName: 0, withNumber: 0 },
        feed, listings: await store.listingModel.estimatedDocumentCount(),
        filteredListings: await jobs.countDocuments({ feedKey, saved: true, dormant: false, failure: null }),
        pending: await jobs.countDocuments({ feedKey, pending: true }),
        quarantined: await jobs.countDocuments({ feedKey, due: null, dormant: false }),
        oldestDue: oldest?.due ?? null,
      };
    },
  };
}
