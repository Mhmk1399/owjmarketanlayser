import { config } from "../config.js";
import { JsonMarketStore } from "../storage/jsonStore.js";
import { MongoMarketStore } from "../storage/mongoMarketStore.js";

export async function createStore(logger, { reconcileCrawlerState = false, processRole = "api" } = {}) {
  if (process.env.NODE_ENV === "production" && !config.mongoUri) {
    throw new Error("MONGODB_URI is required in production");
  }
  const Store = config.mongoUri ? MongoMarketStore : JsonMarketStore;
  const listingCacheLimit = processRole === "crawler"
    ? config.listingCache.crawlerLimit
    : config.listingCache.apiLimit;
  const store = new Store(config.paths, logger, {
    snapshotEvery: config.jsonSnapshotEvery,
    mongoUri: config.mongoUri,
    mongoDbName: config.mongoDbName,
    catalogExcludedListingTokens: config.catalogExcludedListingTokens,
    mongoAutoIndex: config.mongoAutoIndex,
    mongoRetry: config.mongoRetry,
    reconcileCrawlerState,
    listingCacheLimit,
    processRole,
  });
  await store.init();
  return store;
}
