import { Listing } from "../models/listing.js";

// The worker and on-demand map enrichment share a single collection and
// validation rules. Private contact fields are never part of these rows.
export function kashanoListingModel(connection) {
  const collection = "kashano_listings";
  if (connection.models[collection]) return connection.models[collection];
  const schema = Listing.schema.clone();
  schema.clearIndexes();
  schema.remove(["contactPhone", "contactFetchedAt", "contactRetryAt", "contactLeaseId"]);
  for (const [keys, options] of Listing.schema.indexes()) {
    if (options.unique) schema.index(keys, options);
  }
  return connection.model(collection, schema, collection);
}
