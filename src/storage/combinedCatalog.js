import { Types } from "mongoose";
import { activeScoreFilter, poolQuality } from "../scoring/activeScore.js";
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
    pipeline: [{ $match: activeJobs }, { $project: { "facts.kashanoAreaId": 1, "coverage.images": 1, "coverage.contactNumber": 1, "coverage.address": 1, "coverage.videos": 1 } }],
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

const hasDivarPhone = { contactPhone: /^09[0-9]{9}$/ };
const hasKashanoPhone = { "job.coverage.contactNumber": true };

// Contact and job data are used only inside Mongo. The score lookup is
// indexed by token + model and returns at most one row per listing.
function poolPipeline(filter, provider, project) {
  const eligible = { ...filter, ...poolQuality };
  const kashano = [
    { $match: { ...eligible, "source.provider": "kashano" } },
    ...joinJobs, { $match: hasKashanoPhone }, project(true),
  ];
  if (provider === "kashano") return kashano;
  const divar = [
    { $match: { ...eligible, ...hasDivarPhone, "source.provider": { $in: ["divar", null] } } },
    project(false),
  ];
  if (!provider) divar.push({ $unionWith: { coll: "kashano_listings", pipeline: kashano } });
  return divar;
}

// Keep model training independent of contact availability. The scorer sees
// the same non-private fields for both sources, never a phone or private job.
export async function* scoringRows(db, collection) {
  const projection = {
    _id: 0, token: 1, "source.provider": 1, title: 1, url: 1, neighborhood: 1, subcategory: 1,
    property: 1, pricing: 1, amenities: 1, coordinates: 1, imageCount: 1, "lifecycle.status": 1,
    quality: 1, firstSeenAt: 1, lastSeenAt: 1,
  };
  yield* db.collection(collection).find({ "source.provider": { $in: ["divar", null] } }, { projection })
    .sort({ token: 1 }).allowDiskUse().batchSize(500);
  yield* db.collection("kashano_listings").aggregate([
    { $match: { "source.provider": "kashano", "quality.outcome": "scoring-ready" } },
    { $sort: { token: 1 } }, ...joinJobs,
    { $project: { ...projection, imageCount: { $ifNull: ["$job.coverage.images", 0] } } },
  ], { allowDiskUse: true, batchSize: 500 });
}

// The workshop already holds the active score snapshot. Stream only the
// requested public property fields and intersect with that snapshot there.
export function scenarioRows(db, collection, projection, filter) {
  const fields = Object.fromEntries(Object.keys(projection).filter(key => projection[key] === 1 &&
    key !== "imageCount" && key !== "_id" && Object.hasOwn(catalogProjection, key)).map(key => [key, 1]));
  const pipeline = poolPipeline(filter, null, kashano => ({ $project: {
    _id: 1, token: 1, ...fields,
    ...(kashano && { hasAddress: "$job.coverage.address", hasVideo: {
      $cond: [{ $isNumber: "$job.coverage.videos" }, { $gt: ["$job.coverage.videos", 0] }, null],
    } }),
    imageCount: kashano ? { $ifNull: ["$job.coverage.images", 0] } : { $size: { $ifNull: ["$images", []] } },
  } }));
  return db.collection(collection).aggregate(pipeline, { maxTimeMS: 15000, batchSize: 400 });
}

function positive(value) {
  return { $cond: [{ $and: [{ $isNumber: value }, { $gt: [value, 0] }] }, value, null] };
}

function districtReport() {
  const measures = {
    count: { $sum: 1 },
    averageScore: { $avg: "$score.recommendation" },
    averageConfidence: { $avg: "$score.confidence" },
    averageRisk: { $avg: "$score.risk" },
    averagePrice: { $avg: positive("$pricing.price") },
    averagePricePerMeter: { $avg: { $ifNull: [positive("$pricing.pricePerMeter"), {
      $cond: [{ $and: [positive("$pricing.price"), positive("$property.area")] },
        { $divide: ["$pricing.price", "$property.area"] }, null],
    }] } },
    averageArea: { $avg: positive("$property.area") },
    averageRooms: { $avg: "$property.rooms" },
    averageYear: { $avg: positive("$property.constructionYear") },
    withParking: { $sum: { $cond: [{ $eq: ["$amenities.parking", true] }, 1, 0] } },
    withElevator: { $sum: { $cond: [{ $eq: ["$amenities.elevator", true] }, 1, 0] } },
    withPhotos: { $sum: { $cond: [{ $gt: ["$imageCount", 0] }, 1, 0] } },
  };
  return { $facet: {
    // A neighborhood on a boundary may contribute to two districts. Compute
    // the city total before unwinding so it counts each listing just once.
    summary: [{ $group: { _id: null, ...measures } }],
    regions: [{ $unwind: "$regions" }, { $group: { _id: "$regions", ...measures } }],
  } };
}

function emptyCatalog(mode) {
  if (mode === "facets") return { districts: [], categories: [], bounds: {} };
  if (mode === "districts") return { total: 0, summary: { count: 0 },
    regions: Array.from({ length: 22 }, (_, i) => ({ region: i + 1, count: 0 })) };
  return { total: 0, listings: [] };
}

export async function catalogQuery(db, collection, { filter, catalog, offset, limit, sortBy, maxTimeMS }) {
  const { mode, region, rankedTokens, provider, scoreCriteria, scenarioScores } = catalog;
  const model = await db.collection("modelversions").findOne({ kind: "batch-price", status: "active" },
    { projection: { modelId: 1 }, maxTimeMS });
  if (!model?.modelId || rankedTokens?.length === 0) return emptyCatalog(mode);
  const pipeline = poolPipeline(filter, provider, kashano => ({ $project: {
    token: 1, neighborhood: 1, subcategory: 1, "pricing.price": 1, "property.area": 1, lastSeenAt: 1,
    ...((mode === "districts" || region) && { regions: kashano ? kashanoRegions : divarRegions }),
    ...(mode === "districts" && {
      "pricing.pricePerMeter": 1, "property.rooms": 1, "property.constructionYear": 1,
      "amenities.parking": 1, "amenities.elevator": 1,
      imageCount: kashano ? { $ifNull: ["$job.coverage.images", 0] } : { $size: { $ifNull: ["$images", []] } },
    }),
  } }));
  if (region) pipeline.push({ $match: { regions: region } });
  pipeline.push({ $lookup: {
    from: "listingscores", localField: "token", foreignField: "token", as: "score",
    pipeline: [
      { $match: activeScoreFilter(model.modelId) },
      ...(!rankedTokens && scoreCriteria ? [{ $match: scoreCriteria }] : []),
      { $limit: 1 },
      { $project: { _id: 0, rank: 1, recommendation: 1, confidence: 1, risk: 1, band: 1,
        propertyQuality: 1, generatedAt: 1 } },
    ],
  } }, { $unwind: "$score" });
  if (rankedTokens && mode !== "facets") {
    pipeline.push({ $set: { order: { $indexOfArray: [{ $literal: rankedTokens }, "$token"] } } });
    if (mode === "districts" && scenarioScores?.length === rankedTokens.length) {
      pipeline.push({ $set: { "score.recommendation": { $arrayElemAt: [{ $literal: scenarioScores }, "$order"] } } });
    }
  }
  const source = provider === "kashano" ? "kashano_listings" : collection;
  const run = stages => db.collection(source).aggregate([...pipeline, ...stages],
    { maxTimeMS, allowDiskUse: true }).next();
  const total = [{ $count: "count" }];
  if (mode === "districts") {
    const data = await run([districtReport()]);
    const { _id, ...summary } = data.summary[0] ?? { count: 0 };
    const byRegion = new Map(data.regions.map(({ _id, ...stats }) => [Number(_id), stats]));
    return { total: summary.count, summary, regions: Array.from({ length: 22 }, (_, i) =>
      ({ region: i + 1, count: 0, ...byRegion.get(i + 1) })) };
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
  const result = await run([{ $facet: {
    total, rows: [
      { $sort: rankedTokens ? { order: 1 } : sortBy }, { $skip: offset }, { $limit: limit },
      { $project: { token: 1, score: 1 } },
    ],
  } }]);
  const tokens = result.rows.map(row => row.token);
  const items = await catalogRows(db, collection, tokens, { maxTimeMS, summary: true });
  return { total: result.total[0]?.count ?? 0, listings: result.rows.flatMap(({ token, score }) => {
    const row = items.get(token);
    return row ? [{ ...row, marketScore: score }] : [];
  }) };
}

export async function catalogRows(db, collection, tokens, {
  maxTimeMS = 4000, summary = false, identity = false, photosOnly = false,
} = {}) {
  const ids = tokens.filter(isCatalogId).map(mongoId);
  const filter = ids.length ? { $or: [{ token: { $in: tokens } }, { _id: { $in: ids } }] } : { token: { $in: tokens } };
  const projection = identity ? { token: 1, _id: 1 }
    : photosOnly ? { token: 1, "source.provider": 1, images: 1 }
    : { ...catalogProjection };
  if (summary && !identity) {
    // The card only needs a count to request each photo by index. Count the
    // actual array for older Divar records with missing or stale imageCount.
    // The Kashano projection below reads its count from encrypted-detail coverage.
    projection.imageCount = { $size: { $ifNull: ["$images", []] } };
    delete projection.images;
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
