import { Types } from "mongoose";
import { TEHRAN_FOCUS_AREAS } from "../collector/tehranAreas.js";
import { feedKey } from "../kashano/filters.js";
import districts from "../kashano/districts.json" with { type: "json" };

// Kashano's /map/areas atownID maps the 29 selected areas and their children
// to municipal districts. Their areaID values are unrelated to Divar place IDs.
const kashanoRegions = {
  $switch: {
    branches: Object.entries(districts).map(([district, ids]) => ({
      case: { $in: ["$job.facts.kashanoAreaId", ids] }, then: [Number(district)],
    })),
    default: [],
  },
};

const byDistrict = new Map();
for (const area of TEHRAN_FOCUS_AREAS) {
  for (const district of area.municipalDistricts) {
    if (!byDistrict.has(district)) byDistrict.set(district, []);
    byDistrict.get(district).push(area);
  }
}

// Legacy rows can predate the district tags. Use only approved area names
// and IDs as fallback. A neighborhood may belong to more than one district.
const divarRegions = {
  $cond: [
    { $gt: [{ $size: { $ifNull: ["$crawlPartition.area.municipalDistricts", []] } }, 0] },
    "$crawlPartition.area.municipalDistricts",
    { $concatArrays: Array.from(byDistrict, ([district, areas]) => ({
      $cond: [{ $or: [
        { $in: ["$crawlPartition.area.id", areas.map(a => a.id)] },
        { $in: ["$neighborhood", areas.map(a => a.name)] },
      ] }, [district], []],
    })) },
  ],
};

const activeJobs = { feedKey, saved: true, dormant: { $ne: true }, failure: null };
const joinJobs = [
  { $lookup: {
    from: "kashano_jobs", localField: "source.externalId", foreignField: "_id",
    pipeline: [{ $match: activeJobs }, { $project: { "facts.kashanoAreaId": 1, "coverage.images": 1 } }],
    as: "job",
  } },
  { $unwind: "$job" },
];

export const catalogProjection = {
  _id: 1, schemaVersion: 1, token: 1, "source.provider": 1, url: 1, title: 1, description: 1,
  category: 1, subcategory: 1, city: 1, district: 1, neighborhood: 1,
  resolvedLocation: 1, attributes: 1, extraction: 1, property: 1, propertyDetails: 1, pricing: 1, amenities: 1,
  images: 1, imageCount: 1, advertiserType: 1, advertiserSignals: 1, media: 1,
  coordinates: 1, nearbyPlaces: 1, publication: 1, quality: 1, lifecycle: 1,
  firstSeenAt: 1, lastSeenAt: 1,
};

export function catalogId(row) {
  return "p_" + row._id.toString();
}
export const isCatalogId = token => /^p_[a-f0-9]{24}$/.test(token);
const mongoId = token => new Types.ObjectId(token.slice(2));

function combined(filter, includeRegions) {
  const shape = fromKashano => ({ $project: {
    token: 1, neighborhood: 1, subcategory: 1, "pricing.price": 1, "property.area": 1, lastSeenAt: 1,
    ...(includeRegions && { regions: fromKashano ? kashanoRegions : divarRegions }),
  } });
  return [
    { $match: { ...filter, "source.provider": { $in: ["divar", null] } } },
    shape(false),
    { $unionWith: { coll: "kashano_listings", pipeline: [
      { $match: { ...filter, "source.provider": "kashano" } }, ...joinJobs, shape(true),
    ] } },
  ];
}

// Sort, count, filter and paginate the combined result in Mongo. Only hydrate
// the selected page, never the entire feed or any encrypted contact payload.
export async function catalogQuery(db, collection, { filter, catalog, offset, limit, sortBy, maxTimeMS }) {
  const { mode, region, rankedTokens } = catalog;
  const pipeline = combined(filter, mode === "districts" || Boolean(region));
  const run = stages => db.collection(collection).aggregate([...pipeline, ...stages],
    { maxTimeMS, allowDiskUse: true }).next();
  const total = [{ $count: "count" }];
  if (mode === "districts") {
    const data = await run([{ $facet: {
      total,
      regions: [{ $unwind: "$regions" }, { $group: { _id: "$regions", count: { $sum: 1 } } }],
    } }]);
    const counts = new Map(data.regions.map(({ _id, count }) => [Number(_id), count]));
    return { total: data.total[0]?.count ?? 0, regions: Array.from({ length: 22 }, (_, i) =>
      ({ region: i + 1, count: counts.get(i + 1) ?? 0 })) };
  }
  if (mode === "facets") {
    const data = await run([{ $group: {
      _id: null, districts: { $addToSet: "$neighborhood" }, categories: { $addToSet: "$subcategory" },
      minPrice: { $min: "$pricing.price" }, maxPrice: { $max: "$pricing.price" },
      minArea: { $min: "$property.area" }, maxArea: { $max: "$property.area" },
    } }]);
    const { _id, districts = [], categories = [], ...bounds } = data || {};
    return { districts: districts.filter(Boolean).sort(), categories: categories.filter(Boolean).sort(), bounds };
  }
  if (region) pipeline.push({ $match: { regions: region } });
  const result = await run([{ $facet: {
    total, rows: [
      ...(rankedTokens ? [{ $set: { order: { $indexOfArray: [{ $literal: rankedTokens }, "$token"] } } }] : []),
      { $sort: rankedTokens ? { order: 1 } : sortBy }, { $skip: offset }, { $limit: limit },
      { $project: { token: 1 } },
    ],
  } }]);
  const tokens = result.rows.map(row => row.token);
  const items = await catalogRows(db, collection, tokens, { maxTimeMS, summary: true });
  return { total: result.total[0]?.count ?? 0, listings: tokens.map(token => items.get(token)).filter(Boolean) };
}

export async function catalogRows(db, collection, tokens, { maxTimeMS = 4000, summary = false, identity = false } = {}) {
  const ids = tokens.filter(isCatalogId).map(mongoId);
  const filter = ids.length ? { $or: [{ token: { $in: tokens } }, { _id: { $in: ids } }] } : { token: { $in: tokens } };
  const projection = identity ? { token: 1, _id: 1 } : { ...catalogProjection,
    ...(summary && { images: { $slice: [{ $ifNull: ["$images", []] }, 1] } }) };
  if (summary) {
    delete projection.nearbyPlaces;
    delete projection.attributes;
    delete projection.extraction;
  }
  const find = (name, stages) => db.collection(name).aggregate(stages, { maxTimeMS }).toArray();
  const sets = await Promise.all([
    find(collection, [{ $match: { ...filter, "source.provider": { $in: ["divar", null] } } }, { $project: projection }]),
    ids.length || tokens.some(t => t.startsWith("kashano_"))
      ? find("kashano_listings", [
        { $match: { ...filter, "source.provider": "kashano" } }, ...joinJobs,
        { $project: { ...projection, ...(!identity && { imageCount: { $ifNull: ["$job.coverage.images", 0] } }) } },
      ]) : [],
  ]);
  const result = new Map();
  for (const row of sets.flat()) {
    result.set(catalogId(row), row);
    result.set(row.token, row);
  }
  return result;
}
