import { feedKey } from "../kashano/filters.js";
import { privateRecords, privateSettings } from "../kashano/privateRecords.js";

const activeFeed = { feedKey, dormant: { $ne: true }, failure: { $ne: "outside-feed" } };

const pageSize = 12;
const maxTimeMS = 4000;
const fields = ["area", "rooms", "floor", "totalFloors", "unitsPerFloor", "constructionYear"];
const amenities = ["parking", "storage", "balcony", "elevator"];
const flags = ["contactName", "contactNumber", "visitNumber", "address", "plaque", "unit", "coordinates",
  "description", "direction", "deed", "heatingCooling", "flooring", "facade", "cabinets", "bathroom", "facilities"];
const numeric = n => Number.isFinite(n) ? n : null;
const boolean = v => typeof v === "boolean" ? v : null;
const pick = (keys, fn) => Object.fromEntries(keys.map(key => [key, fn(key)]));
const statuses = ["ready", "pending", "issue"];
const sorts = {
  latest: { fetchedAt: -1, seenAt: -1 }, high: { "facts.price": -1 },
  low: { "facts.price": 1 }, largest: { "facts.area": -1 },
};

function present(job, listing) {
  const { facts = {}, coverage } = job;
  const price = numeric(listing?.pricing?.price ?? facts.price);
  const area = numeric(listing?.property?.area ?? facts.area);
  return {
    id: job._id, status: job.status, deal: facts.deal, neighborhood: listing?.neighborhood ?? facts.neighborhood,
    city: listing?.city ?? facts.city, areaId: numeric(facts.kashanoAreaId),
    seenAt: job.seenAt, fetchedAt: job.fetchedAt ?? null,
    price, pricePerMeter: numeric(listing?.pricing?.pricePerMeter ?? facts.pricePerMeter) ??
      (area && price != null ? Math.round(price / area) : null),
    property: pick(fields, key => numeric(listing?.property?.[key] ?? facts[key])),
    amenities: pick(amenities, key => boolean(listing?.amenities?.[key] ?? facts[key])),
    coverage: coverage ? { ...pick(flags, key => boolean(coverage[key])),
      images: numeric(coverage.images), videos: numeric(coverage.videos) } : null,
    archived: Boolean(job.privateCapturedAt),
  };
}

// Read only current-query jobs. Join the normalized records for this page
// only, so a detail queue cannot make discovered summaries disappear.
export async function kashanoCatalog(db, params) {
  const page = Math.min(10000, Math.max(1, parseInt(params.get("page"), 10) || 1));
  const status = params.get("status");
  const sort = params.get("sort");
  const deal = params.get("deal");
  const q = params.get("q")?.trim().slice(0, 100);
  const missing = params.get("missing");
  const match = { ...activeFeed };
  if (q) {
    const value = q.replace(/^kashano_/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.$or = [{ "facts.neighborhood": { $regex: value } }, { _id: { $regex: value, $options: "i" } }];
  }
  if (["SALE_OR_EXCHANGE", "ADVANCE_SALE"].includes(deal)) match["facts.deal"] = deal;
  if (["contactNumber", "description", "coordinates", "contactName"].includes(missing)) match["coverage." + missing] = false;
  if (missing === "images") match["coverage.images"] = 0;
  const order = Object.hasOwn(sorts, sort) ? sorts[sort] : sorts.latest;
  const [results, state] = await Promise.all([
    db.collection("kashano_jobs").aggregate([
      { $match: match },
      { $set: { status: { $switch: { branches: [
        { case: { $ne: [{ $ifNull: ["$failure", null] }, null] }, then: "issue" },
        { case: "$pending", then: "pending" },
        { case: "$saved", then: "ready" },
      ], default: "issue" } } } },
      { $facet: {
        counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        rows: [
          ...(statuses.includes(status) ? [{ $match: { status } }] : []),
          { $sort: { ...order, _id: 1 } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize },
          { $project: { status: 1, saved: 1, seenAt: 1, fetchedAt: 1, privateCapturedAt: 1, facts: 1, coverage: 1 } },
        ],
      } },
    ], { maxTimeMS }).toArray(),
    db.collection("kashano_state").findOne({ _id: "feed", feedKey }, { projection: { lastPollAt: 1 }, maxTimeMS }),
  ]);
  const { counts, rows } = results[0];
  const totals = pick(statuses, key => counts.find(row => row._id === key)?.count ?? 0);
  totals.all = totals.ready + totals.pending + totals.issue;
  const tokens = rows.filter(row => row.status === "ready").map(row => "kashano_" + row._id);
  const saved = tokens.length ? await db.collection("kashano_listings").find({
    "source.provider": "kashano", token: { $in: tokens },
  }, { projection: { token: 1, property: 1, pricing: 1, amenities: 1, city: 1, neighborhood: 1 }, maxTimeMS }).toArray() : [];
  const indexed = new Map(saved.map(row => [row.token, row]));
  return { page, pageSize, totals, lastPollAt: state?.lastPollAt ?? null,
    listings: rows.map(row => present(row, indexed.get("kashano_" + row._id))) };
}

// Keep provider permissions, notes, account data and unknown fields out of
// the browser. Preserve zero values, original phone strings and Persian text.
function fieldsOf(record, names) {
  if (!record || typeof record !== "object") return undefined;
  return Object.fromEntries(names.split(" ").filter(key => Object.hasOwn(record, key)).map(key => [key, record[key]]));
}

function poster(raw) {
  if (!raw) return null;
  const contactFields = "name tel1 tel2 visitTel visitPerson";
  const address = fieldsOf(raw.address, "stateID cityID areaID generic aPrivate plaq unitNo latitude longitude state city area");
  if (address?.area && typeof address.area === "object") address.area = fieldsOf(address.area, "areaID name");
  const lead = fieldsOf(raw.lead, "_id dType commissionTerms dscr fillState rentConditions transferType ownership publishStateDuration sortTime state presentation code ownerIsBuilder");
  if (lead) {
    lead.contact = fieldsOf(raw.lead.contact, contactFields);
    lead.price = fieldsOf(raw.lead.price, "meter total rahn rent desc canExchange exchangeCondition mortgageTo rentTo rahnRent");
  }
  const result = fieldsOf(raw, "_id eType sizeSubs size ceilHeight bar age rooms floor floorUnits floors phoneLines viewMaterial cabinet toilet flooring facilities parking sanadState sanadStateMore arzegozar eslahi direction fitfor fitforOther tasisat areaID dealType");
  for (const kind of ["images", "videos"]) {
    if (Array.isArray(raw[kind])) result[kind] = raw[kind].map(value => typeof value === "string" ? value : fieldsOf(value, "url"));
  }
  return { ...result, address, lead, contact: fieldsOf(raw.contact, contactFields) };
}

export async function kashanoDetail(connection, id, principal, env = process.env) {
  if (!/^[A-Za-z0-9_-]{1,192}$/.test(id)) return null;
  const db = connection.db;
  const job = await db.collection("kashano_jobs").findOne({ ...activeFeed, _id: id }, { maxTimeMS });
  if (!job) return null;
  const records = privateRecords(connection, privateSettings(db.databaseName, env));
  const record = await records.read(id, principal, { allowMissing: true });
  const saved = await db.collection("kashano_listings").findOne({
    "source.provider": "kashano", token: "kashano_" + id,
  }, { maxTimeMS, projection: { property: 1, pricing: 1, amenities: 1, city: 1, neighborhood: 1 } });
  const status = job.failure ? "issue" : job.pending ? "pending" : job.saved ? "ready" : "issue";
  return {
    source: record.source, summaryAt: record.summaryAt ?? null, detailAt: record.detailAt ?? null,
    summary: poster(record.summary), detail: poster(record.detail),
    listing: present({ ...job, status }, saved),
  };
}
