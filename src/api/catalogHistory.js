import { catalogId, isCatalogId } from "../storage/combinedCatalog.js";

const tokenPattern = /^[A-Za-z0-9_-]{1,200}$/;
const eventTypes = ["new-listing", "refreshed", "unchanged", "seen", "price-changed",
  "reappeared", "not-seen", "possibly-removed", "removed"];
const observationTypes = ["created", "changed", "legacy-import"];
const statuses = ["active", "not-seen", "possibly-removed", "removed"];
const money = value => Number.isFinite(value) && value >= 0 ? value : null;
function timestamp(value) {
  const date = typeof value === "string" ? new Date(value) : value;
  return date instanceof Date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

// Keep the projection and response explicit. Snapshots can include contact
// details, descriptions, URLs and internal keys, even for old listings.
const eventProjection = { _id: 0, observedAt: 1, type: 1, basis: 1, price: 1, previousPrice: 1 };
const observationProjection = {
  _id: 0, observedAt: 1, eventType: 1, "snapshot.lifecycle.status": 1, "snapshot.publication.at": 1,
  "snapshot.pricing.price": 1, "snapshot.pricing.pricePerMeter": 1,
  "snapshot.pricing.deposit": 1, "snapshot.pricing.rent": 1,
};

function eventView(event) {
  return {
    observedAt: timestamp(event.observedAt),
    type: eventTypes.includes(event.type) ? event.type : null,
    basis: ["public-observation", "coverage-inference"].includes(event.basis) ? event.basis : null,
    price: money(event.price),
    previousPrice: money(event.previousPrice),
  };
}

function observationView({ observedAt, eventType, snapshot }) {
  const status = snapshot?.lifecycle?.status;
  const pricing = snapshot?.pricing;
  return {
    observedAt: timestamp(observedAt),
    type: observationTypes.includes(eventType) ? eventType : null,
    status: statuses.includes(status) ? status : null,
    price: money(pricing?.price),
    pricePerMeter: money(pricing?.pricePerMeter),
    deposit: money(pricing?.deposit),
    rent: money(pricing?.rent),
    publication: { at: timestamp(snapshot?.publication?.at) },
  };
}

export async function catalogHistory(store, token, { admin = false, limit = 50, before = null } = {}) {
  if (typeof token !== "string" || !tokenPattern.test(token) || (!admin && token.startsWith("kashano_"))) return null;
  if (before !== null && !timestamp(before)) throw new RangeError("invalid-history-date");

  // This lookup also enforces the active feed and saved job checks. The
  // collector reserves the kashano_ prefix on canonical listing tokens.
  const row = (await store.catalogRows([token], { identity: true })).get(token);
  if (!row?._id || typeof row.token !== "string" || !tokenPattern.test(row.token)) return null;
  const alias = catalogId(row);
  if (!isCatalogId(alias) || (token !== alias && token !== row.token)) return null;
  const kashano = row.token.startsWith("kashano_");

  const filter = { token: row.token };
  if (before !== null) filter.observedAt = { $lt: new Date(before) };
  const count = Number.isFinite(limit) ? Math.min(100, Math.max(1, Math.trunc(limit))) : 50;
  const read = (name, projection) => store.mongo.connection.db.collection(name)
    .find(filter, { projection, maxTimeMS: 4000 }).sort({ observedAt: -1 }).limit(count).toArray();
  const [events, observations] = await Promise.all([
    read(kashano ? "kashano_activities" : store.activityModel.collection.name, eventProjection),
    read(kashano ? "kashano_observations" : store.observationModel.collection.name, observationProjection),
  ]);
  return {
    schemaVersion: "1.0.0",
    token: admin ? row.token : alias,
    events: events.map(eventView),
    observations: observations.map(observationView),
  };
}
