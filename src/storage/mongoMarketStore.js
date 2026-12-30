import { assertIdentity, identityFilter, divarScope } from "../collector/listingSource.js";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Listing } from "../models/listing.js";
import { kashanoListingModel } from "../kashano/listingModel.js";
import { ListingObservation } from "../models/listingObservation.js";
import { CrawlRun, ServiceState } from "../models/crawlState.js";
import { ScoringScenario } from "../models/scoringScenario.js";
import { DriftMetric, ListingScore, ModelVersion, TrainingRun } from "../models/scoringState.js";
import { BuyerRequirement } from "../models/buyerRequirement.js";
import { JsonMarketStore } from "./jsonStore.js";
import { apartmentSaleSubcategory, inApartmentSaleSearch, nextLifecycleStatus } from "../collector/listingPolicy.js";
import { withMongoRetry } from "./mongoRetry.js";
import { persistScoringGeneration, promoteModel, rollbackModel } from "../scoring/modelRegistry.js";
import { normalizeListingPage } from "./listingPagination.js";
import { catalogQuery, catalogRows, scenarioRows } from "./combinedCatalog.js";
import { DurableCrawlQueue } from "../collector/durableCrawlQueue.js";
import { ListingActivity } from "../models/listingActivity.js";
import { listingActivities, lifecycleActivities, possiblePropertyLink } from "../collector/listingHistory.js";
import { ListingPropertyLink } from "../models/listingPropertyLink.js";
import { describeListingEvidence, listingEvidenceRunId } from "../api/listingEvidence.js";
import { cleanListings } from "../scoring/cleanListings.js";
import { buildMarketMetricsPipeline, normalizeMarketMetrics } from "./marketMetrics.js";
import {
  buildBuyerMongoFilter,
  criteriaFingerprint,
  decodeMatchCursor,
  encodeMatchCursor,
  rankBuyerCandidates,
} from "../search/buyerMatcher.js";

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

export class MongoMarketStore extends JsonMarketStore {
  constructor(paths, logger, {
    mongoUri, mongoDbName, snapshotEvery = 25,
    listingModel = Listing, observationModel = ListingObservation,
    serviceStateModel = ServiceState, crawlRunModel = CrawlRun,
    scoringScenarioModel = ScoringScenario,
    modelVersionModel = ModelVersion, trainingRunModel = TrainingRun,
    listingScoreModel = ListingScore, driftMetricModel = DriftMetric,
    buyerRequirementModel = BuyerRequirement,
    mongoRetry = {},
    mongoAutoIndex = false,
    reconcileCrawlerState = true,
    listingCacheLimit = 5_000,
    catalogExcludedListingTokens = [],
    processRole = "api",
    activityModel = ListingActivity,
    propertyLinkModel = ListingPropertyLink,
  } = {}) {
    super(paths, logger, { snapshotEvery });
    this.mongoUri = mongoUri;
    this.mongoDbName = mongoDbName;
    this.listingModel = listingModel;
    this.observationModel = observationModel;
    this.serviceStateModel = serviceStateModel;
    this.crawlRunModel = crawlRunModel;
    this.scoringScenarioModel = scoringScenarioModel;
    this.modelVersionModel = modelVersionModel;
    this.trainingRunModel = trainingRunModel;
    this.listingScoreModel = listingScoreModel;
    this.driftMetricModel = driftMetricModel;
    this.buyerRequirementModel = buyerRequirementModel;
    this.mongoRetry = mongoRetry;
    this.mongoAutoIndex = mongoAutoIndex;
    this.reconcileCrawlerState = reconcileCrawlerState;
    this.listingCacheLimit = Math.max(0, Math.floor(listingCacheLimit));
    this.processRole = processRole;
    // Only catalog reads apply this scope. Direct links and saved listings stay resolvable.
    this.catalogTokenFilter = catalogExcludedListingTokens.length ? { token: { $nin: catalogExcludedListingTokens } } : {};
    this.totalListingCount = 0;
    this.mongo = null;
    this.crawlQueue = new DurableCrawlQueue();
    this.activityModel = activityModel;
    this.propertyLinkModel = propertyLinkModel;
    this.marketMetricsCache = null;
  }

  async mongoOperation(label, operation) {
    return withMongoRetry(operation, {
      ...this.mongoRetry,
      onRetry: ({ attempt, nextAttempt, delayMs, error }) => {
        this.logger.warn("store.mongo.retry", "Transient MongoDB operation failed; retrying", {
          operation: label, attempt, nextAttempt, delayMs,
          error: error.message,
        });
      },
    });
  }

  cacheListing(listing) {
    if (!listing || !this.listingCacheLimit) return listing;
    // Map insertion order acts as a small LRU. Reads from Mongo refresh an
    // entry, and the oldest cached document is discarded at the hard limit.
    this.listings.delete(listing.token);
    this.listings.set(listing.token, listing);
    while (this.listings.size > this.listingCacheLimit) {
      this.listings.delete(this.listings.keys().next().value);
    }
    return listing;
  }

  hydrateListingCache(documents = [], total = documents.length) {
    this.listings.clear();
    // Mongo returns newest first. Insert in reverse order so later LRU
    // eviction removes the oldest cached listing, not the newest one.
    for (const document of [...documents].reverse()) {
      const { _id, ...value } = document;
      this.cacheListing(plain(value));
    }
    this.totalListingCount = total;
    return this.cacheStatus();
  }

  cacheStatus() {
    return {
      role: this.processRole,
      cachedListings: this.listings.size,
      totalListings: this.totalListingCount,
      limit: this.listingCacheLimit,
      complete: this.totalListingCount <= this.listings.size,
      authority: "mongodb",
    };
  }

  async init() {
    if (!this.mongoUri) throw new Error("MongoMarketStore requires MONGODB_URI");
    this.mongo = await this.mongoOperation("connect", () => mongoose.connect(this.mongoUri, {
      dbName: this.mongoDbName,
      autoIndex: this.mongoAutoIndex,
      // Production schema creation belongs to explicit, versioned migrations.
      // Keeping autoCreate disabled also allows read-only service recovery when
      // Atlas temporarily blocks writes (for example, at a storage quota).
      autoCreate: false,
      serverSelectionTimeoutMS: 30_000,
      maxPoolSize: 20,
      minPoolSize: 2,
    }));
    await Promise.all([
      this.listingModel.init(), this.observationModel.init(),
      this.serviceStateModel.init(), this.crawlRunModel.init(),
      this.scoringScenarioModel.init(),
      this.modelVersionModel.init(), this.trainingRunModel.init(),
      this.listingScoreModel.init(), this.driftMetricModel.init(),
      this.buyerRequirementModel.init(),
      this.crawlQueue.init(),
      this.activityModel.init(),
      this.propertyLinkModel.init(),
    ]);
    const [total, documents] = await this.mongoOperation("listing-cache.hydrate", () => Promise.all([
      this.listingModel.countDocuments({}),
      this.listingCacheLimit
        ? this.listingModel.find({}).sort({ lastSeenAt: -1, token: 1 })
          .limit(this.listingCacheLimit).lean()
        : Promise.resolve([]),
    ]));
    const cache = this.hydrateListingCache(documents, total);
    if (this.reconcileCrawlerState) await this.reconcileInterruptedRun();
    this.logger.info("store.mongo.ready", "MongoDB is the authoritative listing store", {
      listingCount: total,
      cache,
      database: mongoose.connection.name,
      jsonRole: "derived-compatibility-snapshot",
    });
  }

  async reconcileInterruptedRun() {
    const document = await this.serviceStateModel.findOne({ key: "crawler" }).lean();
    if (!document || !["starting", "discovering", "processing"].includes(document.crawl?.status)) return null;
    if (document.crawl.runId && await this.crawlQueue?.cycles?.exists({
      cycleId: document.crawl.runId, status: "active", owner: { $ne: null }, leaseUntil: { $gt: new Date() },
    })) return null;
    const now = new Date().toISOString();
    const { _id, key, ...stored } = plain(document);
    const state = {
      ...stored,
      updatedAt: now,
      crawl: {
        ...stored.crawl,
        status: "failed",
        endedAt: now,
        error: "service-restarted-before-run-completed",
        completeness: {
          ...(stored.crawl.completeness || {}),
          status: "failed",
          stopRequested: true,
        },
      },
    };
    await this.saveServiceState(state);
    this.logger.warn("store.mongo.interrupted-run", "Recovered a stale in-progress crawl as failed", {
      runId: state.crawl.runId,
      previousStatus: document.crawl.status,
      endedAt: now,
    });
    return state;
  }

  async catalogRows(tokens, options) {
    return catalogRows(this.mongo.connection.db, this.listingModel.collection.name, tokens, options);
  }

  scenarioRows(projection) {
    return scenarioRows(this.mongo.connection.db, this.listingModel.collection.name, projection, this.catalogTokenFilter);
  }

  async queryListings({ offset, limit, districts = [], city, area, category, transactionType, advertiserType, query, readiness, status,
    minPrice, maxPrice, minPricePerMeter, maxPricePerMeter, minArea, maxArea, minRooms, maxRooms, minYear,
    amenities = [], minScore, maxScore, minConfidence, maxRisk, scoreBand, seenAfter,
    minLatitude, maxLatitude, minLongitude, maxLongitude, sort = "newest", queryMaxTimeMs = 2_000,
    rankedTokens, scenarioScores, catalog } = {}) {
    ({ offset, limit } = normalizeListingPage({ offset, limit }));
    const filters = this.catalogTokenFilter.token ? [this.catalogTokenFilter] : [];
    const selectedDistricts = [...new Set((districts || []).filter(Boolean))].slice(0, 30);
    if (selectedDistricts.length) filters.push({ $or: [
      { district: { $in: selectedDistricts } },
      { neighborhood: { $in: selectedDistricts } },
      { "crawlPartition.area.name": { $in: selectedDistricts } },
      { "crawlPartition.area.slug": { $in: selectedDistricts } },
      ...(() => {
        const numbers = selectedDistricts.map(Number).filter(Number.isFinite);
        return numbers.length ? [{ "crawlPartition.area.municipalDistricts": { $in: numbers } }] : [];
      })(),
    ] });
    if (area) filters.push({ $or: [
      { "crawlPartition.area.slug": area }, { "crawlPartition.area.name": area },
      ...(Number.isFinite(Number(area)) ? [{ "crawlPartition.area.id": Number(area) }] : []),
    ] });
    if (city) filters.push({ city });
    if (category) filters.push({ $or: [{ "crawlPartition.category": category }, { subcategory: category }] });
    if (transactionType === "buy") filters.push({ "pricing.price": { $ne: null } });
    if (transactionType === "rent") filters.push({ $or: [
      { "pricing.deposit": { $ne: null } }, { "pricing.rent": { $ne: null } },
    ] });
    if (advertiserType) filters.push({ advertiserType });
    if (readiness) filters.push({ "quality.outcome": readiness });
    if (status) filters.push({ "lifecycle.status": status });
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const fields = ["title", "description", "neighborhood"];
      if (!catalog || catalog.admin) fields.push("token");
      filters.push({ $or: fields
        .map((field) => ({ [field]: { $regex: escaped, $options: "i" } })) });
    }
    const range = (field, min, max) => {
      const value = {};
      if (Number.isFinite(min)) value.$gte = min;
      if (Number.isFinite(max)) value.$lte = max;
      if (Object.keys(value).length) filters.push({ [field]: value });
    };
    range("pricing.price", minPrice, maxPrice);
    range("pricing.pricePerMeter", minPricePerMeter, maxPricePerMeter);
    range("property.area", minArea, maxArea);
    range("property.rooms", minRooms, undefined);
    range("property.rooms", undefined, maxRooms);
    range("property.constructionYear", minYear, undefined);
    range("coordinates.latitude", minLatitude, maxLatitude);
    range("coordinates.longitude", minLongitude, maxLongitude);
    if (seenAfter instanceof Date && Number.isFinite(seenAfter.getTime())) filters.push({ lastSeenAt: { $gte: seenAfter } });
    for (const amenity of amenities) filters.push({ [`amenities.${amenity}`]: true });
    const hasScoreFilter = [minScore, maxScore, minConfidence, maxRisk]
      .some(Number.isFinite) || (scoreBand && scoreBand !== "all");
    const scoreCriteria = {};
    const recommendation = {};
    if (Number.isFinite(minScore)) recommendation.$gte = minScore;
    if (Number.isFinite(maxScore)) recommendation.$lte = maxScore;
    if (Object.keys(recommendation).length) scoreCriteria.recommendation = recommendation;
    if (Number.isFinite(minConfidence)) scoreCriteria.confidence = { $gte: minConfidence };
    if (Number.isFinite(maxRisk)) scoreCriteria.risk = { $lte: maxRisk };
    if (scoreBand && scoreBand !== "all") scoreCriteria.band = scoreBand;
    let scoreByToken = new Map();
    const emptyResult = () => ({ total: 0, listings: [] });
    if (!catalog && !rankedTokens && hasScoreFilter) {
      const active = await this.mongoOperation("catalog-score.active-model", () =>
        this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
          .select({ modelId: 1 }).lean());
      if (!active) return emptyResult();
      const scoreFilter = { modelId: active.modelId, ...this.catalogTokenFilter, ...scoreCriteria };
      const matchingScores = await this.mongoOperation("catalog-score.filter", () =>
        this.listingScoreModel.find(scoreFilter)
          .select({ token: 1, rank: 1, recommendation: 1, confidence: 1, propertyQuality: 1, risk: 1, band: 1 })
          .limit(2_000).maxTimeMS(queryMaxTimeMs).lean());
      scoreByToken = new Map(matchingScores.map((score) => [score.token, plain(score)]));
      if (!scoreByToken.size) return emptyResult();
      filters.push({ token: { $in: [...scoreByToken.keys()] } });
    }
    if (catalog && rankedTokens) filters.push({ token: { $in: rankedTokens } });
    const filter = filters.length ? { $and: filters } : {};
    const sortBy = {
      newest: { lastSeenAt: -1, token: 1 },
      "price-asc": { "pricing.price": 1, token: 1 },
      "price-desc": { "pricing.price": -1, token: 1 },
      "area-desc": { "property.area": -1, token: 1 },
    }[sort] || { lastSeenAt: -1, token: 1 };
    if (catalog) {
      return catalogQuery(this.mongo.connection.db, this.listingModel.collection.name, {
        filter, offset, limit, sortBy, maxTimeMS: queryMaxTimeMs,
        catalog: { ...catalog, rankedTokens, scenarioScores, scoreCriteria: hasScoreFilter ? scoreCriteria : null },
      });
    }
    const projection = {
      _id: 0, schemaVersion: 1, token: 1, "source.provider": 1, url: 1, title: 1, description: 1,
      category: 1, subcategory: 1, city: 1, district: 1, neighborhood: 1,
      resolvedLocation: 1, property: 1, propertyDetails: 1, pricing: 1, amenities: 1,
      images: { $slice: 1 }, imageCount: 1, advertiserType: 1, advertiserSignals: 1,
      media: 1, coordinates: 1, publication: 1, quality: 1, lifecycle: 1,
      firstSeenAt: 1, lastSeenAt: 1,
    };
    if (rankedTokens) {
      // Scores already passed the selected scenario's thresholds. Match listing
      // criteria in Mongo, then paginate in scenario order across all batches.
      const page = [];
      let total = 0;
      for (let start = 0; start < rankedTokens.length; start += 1000) {
        const batch = rankedTokens.slice(start, start + 1000);
        const matches = await this.mongoOperation("scenario.match-tokens", () =>
          this.listingModel.find({ ...filter, token: { $in: batch } }, { _id: 0, token: 1 })
            .maxTimeMS(queryMaxTimeMs).lean());
        const selected = new Set(matches.map(({ token }) => token));
        for (const token of batch) {
          if (!selected.has(token)) continue;
          if (total >= offset && page.length < limit) page.push(token);
          total++;
        }
      }
      if (!page.length) return { total, listings: [] };
      const documents = await this.mongoOperation("scenario.listings", () =>
        this.listingModel.find({ ...filter, token: { $in: page } }, projection).maxTimeMS(queryMaxTimeMs).lean());
      const byToken = new Map(documents.map((item) => [item.token, plain(item)]));
      return { total, listings: page.filter((token) => byToken.has(token)).map((token) => byToken.get(token)) };
    }
    const [total, documents] = await this.mongoOperation("listings.query", () => Promise.all([
      this.listingModel.countDocuments(filter).maxTimeMS(queryMaxTimeMs),
      this.listingModel.find(filter, projection).sort(sortBy).skip(offset).limit(limit).maxTimeMS(queryMaxTimeMs).lean(),
    ]));
    return { total, listings: documents.map(({ _id, ...document }) => ({
      ...plain(document),
      ...(scoreByToken.has(document.token) ? { marketScore: scoreByToken.get(document.token) } : {}),
    })) };
  }

  async listingFacets() {
    const scope = this.catalogTokenFilter;
    const [districts, categories, bounds] = await this.mongoOperation("listings.facets", () => Promise.all([
      this.listingModel.distinct("neighborhood", { ...scope, neighborhood: { $nin: [null, ""] } }),
      this.listingModel.distinct("subcategory", { ...scope, subcategory: { $nin: [null, ""] } }),
      this.listingModel.aggregate([
        ...(scope.token ? [{ $match: scope }] : []),
        { $group: { _id: null, minPrice: { $min: "$pricing.price" }, maxPrice: { $max: "$pricing.price" }, minArea: { $min: "$property.area" }, maxArea: { $max: "$property.area" } } },
      ]),
    ]));
    return { districts: districts.sort(), categories: categories.sort(), bounds: bounds[0] || {} };
  }

  async marketMetrics({ now = new Date(), queryMaxTimeMs = 5_000, cacheTtlMs = 30_000 } = {}) {
    const nowDate = now instanceof Date ? now : new Date(now);
    if (!Number.isFinite(nowDate.getTime())) throw new Error("market metrics now must be a valid date");
    const cacheKey = Math.floor(nowDate.getTime() / Math.max(1, cacheTtlMs));
    if (this.marketMetricsCache?.key === cacheKey) return this.marketMetricsCache.promise;
    const promise = this.mongoOperation("market-metrics.aggregate", async () => {
      const activeModel = await this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ _id: 0, modelId: 1, generatedAt: 1 }).maxTimeMS(queryMaxTimeMs).lean();
      const [facets, activeScoreCount, recentActivity] = await Promise.all([
        this.listingModel.aggregate(buildMarketMetricsPipeline(nowDate))
          .option({ maxTimeMS: queryMaxTimeMs, allowDiskUse: true }),
        activeModel ? this.listingScoreModel.countDocuments({ modelId: activeModel.modelId }).maxTimeMS(queryMaxTimeMs) : 0,
        this.activityModel.aggregate([
          { $match: { observedAt: { $gte: new Date(nowDate.getTime() - 86_400_000) } } },
          { $group: { _id: { type: "$type", token: "$token" }, observations: { $sum: 1 } } },
          { $group: { _id: "$_id.type", observations: { $sum: "$observations" }, listingCount: { $sum: 1 } } },
          { $project: { _id: 0, type: "$_id", observations: 1, listingCount: 1 } },
          { $sort: { observations: -1, type: 1 } },
        ]).option({ maxTimeMS: queryMaxTimeMs, allowDiskUse: true }),
      ]);
      const result = normalizeMarketMetrics(facets[0], {
        activeModel,
        activeScoreCount,
        recentActivity,
        generatedAt: nowDate.toISOString(),
      });
      result.limits.aggregationDeadlineMs = queryMaxTimeMs;
      return result;
    });
    this.marketMetricsCache = { key: cacheKey, promise };
    try {
      return await promise;
    } catch (error) {
      if (this.marketMetricsCache?.promise === promise) this.marketMetricsCache = null;
      throw error;
    }
  }

  async listingPhotos(tokens) {
    return this.mongoOperation("listings.photos", () => this.listingModel.find(
      { token: { $in: tokens } }, { _id: 0, token: 1, imageCount: 1, images: { $slice: 4 } },
    ).limit(tokens.length).maxTimeMS(1000).lean());
  }

  async publicListing(token, { queryMaxTimeMs = 2_000 } = {}) {
    const projection = {
      _id: 0, schemaVersion: 1, token: 1, "source.provider": 1, url: 1, title: 1, description: 1,
      category: 1, subcategory: 1, city: 1, district: 1, neighborhood: 1,
      resolvedLocation: 1, property: 1, propertyDetails: 1, pricing: 1, amenities: 1,
      images: 1, imageCount: 1, advertiserType: 1, advertiserSignals: 1, media: 1,
      coordinates: 1, nearbyPlaces: 1, publication: 1, quality: 1, lifecycle: 1,
      firstSeenAt: 1, lastSeenAt: 1,
    };
    const document = await this.mongoOperation("listings.public-detail", () =>
      this.listingModel.findOne({ token }, projection).maxTimeMS(queryMaxTimeMs).lean());
    return document ? plain(document) : null;
  }

  // Bounded by the already-paginated listings; never load the score population.
  async listingEvidenceBatch(listings, { queryMaxTimeMs = 2_000 } = {}) {
    const tokens = [...new Set(listings.map((item) => item.token).filter(Boolean))].slice(0, 40);
    const runIds = [...new Set(listings.map(listingEvidenceRunId).filter(Boolean))].slice(0, 40);
    const result = { scores: new Map(), runs: new Map(), scoreAvailable: false };
    const readRuns = async () => {
      if (!runIds.length) return;
      const rows = await this.crawlRunModel.find({ runId: { $in: runIds } })
        .select({ runId: 1, status: 1, "snapshot.completeness": 1 }).maxTimeMS(queryMaxTimeMs).lean();
      for (const row of rows) result.runs.set(row.runId, plain(row));
    };
    const readScores = async () => {
      if (!tokens.length) { result.scoreAvailable = true; return; }
      const active = await this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ modelId: 1, generatedAt: 1 }).maxTimeMS(queryMaxTimeMs).lean();
      if (active) {
        const rows = await this.listingScoreModel.find({ modelId: active.modelId, token: { $in: tokens } })
          .select({ token: 1, generatedAt: 1, recommendation: 1, confidence: 1, rank: 1, band: 1, "snapshot.explanations": { $slice: 2 } })
          .limit(tokens.length).maxTimeMS(queryMaxTimeMs).lean();
        for (const row of rows) result.scores.set(row.token, plain(row));
      }
      result.scoreAvailable = true;
    };
    await Promise.all([
      readRuns().catch(() => this.logger?.warn("listing.evidence.run-unavailable", "Crawl run evidence is unavailable")),
      readScores().catch(() => this.logger?.warn("listing.evidence.score-unavailable", "Score evidence is unavailable")),
    ]);
    return result;
  }

  async matchBuyerRequirement(requirement, {
    limit = 30, cursor = null, candidateLimit = 500, queryMaxTimeMs = 2_000,
  } = {}) {
    const boundedLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const boundedCandidates = Math.max(boundedLimit, Math.min(1_000, Math.floor(candidateLimit)));
    const filter = buildBuyerMongoFilter(requirement);
    const fingerprint = criteriaFingerprint(requirement);
    const decodedCursor = decodeMatchCursor(cursor, fingerprint);
    const projection = {
      token: 1, "source.provider": 1, url: 1, title: 1, description: 1, images: { $slice: 1 },
      subcategory: 1, neighborhood: 1, district: 1, resolvedLocation: 1,
      property: 1, propertyDetails: 1, pricing: 1, amenities: 1,
      advertiserType: 1, advertiserSignals: 1, media: 1, coordinates: 1,
      quality: 1, lifecycle: 1, publication: 1, firstSeenAt: 1, lastSeenAt: 1,
      contentFingerprint: 1,
    };
    const [total, candidates, activeModel] = await this.mongoOperation("buyer-match.candidates", () => Promise.all([
      this.listingModel.countDocuments(filter).maxTimeMS(queryMaxTimeMs),
      this.listingModel.find(filter, projection).sort({ lastSeenAt: -1, token: 1 })
        .limit(boundedCandidates + 1).maxTimeMS(queryMaxTimeMs).lean(),
      this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ modelId: 1, version: 1, generatedAt: 1 }).maxTimeMS(queryMaxTimeMs).lean(),
    ]));
    const capped = candidates.slice(0, boundedCandidates);
    const scores = activeModel && capped.length
      ? await this.mongoOperation("buyer-match.scores", () => this.listingScoreModel.find({
        modelId: activeModel.modelId,
        token: { $in: capped.map((listing) => listing.token) },
      }).select({ token: 1, rank: 1, recommendation: 1, confidence: 1, propertyQuality: 1, risk: 1, band: 1 })
        .maxTimeMS(queryMaxTimeMs).lean())
      : [];
    const scoreByToken = new Map(scores.map((score) => [score.token, score]));
    let ranked = rankBuyerCandidates(requirement, capped.map(({ _id, ...listing }) => plain(listing)), scoreByToken);
    if (decodedCursor) ranked = ranked.filter((row) => row.matchScore < decodedCursor.score
      || (row.matchScore === decodedCursor.score && row.listing.token > decodedCursor.token));
    const page = ranked.slice(0, boundedLimit);
    const hasMore = ranked.length > boundedLimit || total > boundedCandidates;
    return {
      total,
      evaluated: capped.length,
      truncated: total > boundedCandidates,
      model: activeModel ? plain(activeModel) : null,
      matches: page,
      nextCursor: hasMore && page.length ? encodeMatchCursor(page.at(-1), fingerprint) : null,
    };
  }

  async updateNearbyPlaces(token, nearbyPlaces, existing) {
    if (!existing) existing = (await this.catalogRows([token])).get(token);
    if (!existing || existing.token !== token) return null;
    const kashano = existing.source?.provider === "kashano";
    const model = kashano ? kashanoListingModel(this.mongo.connection) : this.listingModel;
    // A worker can refresh the location while walking routes are in flight.
    // A stale request must never attach those routes to a different position.
    const filter = {
      _id: existing._id, token, ...(kashano ? { "source.provider": "kashano" } : divarScope),
      "coordinates.latitude": existing.coordinates?.latitude ?? null,
      "coordinates.longitude": existing.coordinates?.longitude ?? null,
      lastSeenAt: existing.lastSeenAt ?? null,
    };
    const result = await this.mongoOperation("listing.nearby.update", () =>
      model.updateOne(filter, { $set: { nearbyPlaces } }, { runValidators: true, maxTimeMS: 4000 }));
    if (!result.matchedCount) return null;
    // The projected catalog row is incomplete and never belongs in the Divar cache.
    if (!kashano && this.listings.has(token)) this.cacheListing({ ...this.listings.get(token), nearbyPlaces });
    return { ...existing, nearbyPlaces };
  }

  async loadListing(token) {
    if (!this.mongo) return this.getListing(token);
    const document = await this.listingModel.findOne({ token }).lean();
    if (!document) return null;
    const { _id, ...listing } = plain(document);
    this.cacheListing(listing);
    return listing;
  }

  async writeListingActivities(events, session = null) {
    // Unit-store adapters without a connection can inject their own activity
    // model. In production these writes share the listing transaction.
    if (!events.length || (!this.mongo && this.activityModel === ListingActivity)) return;
    await this.activityModel.bulkWrite(events.map((event) => ({ updateOne: {
      filter: { eventId: event.eventId }, update: { $setOnInsert: event }, upsert: true,
    } })), { ordered: false, ...(session ? { session } : {}) });
  }

  async listingHistory(token, { limit = 50, before = null } = {}) {
    return this.activityModel.find({ token, ...(before ? { observedAt: { $lt: before } } : {}) })
      .select({ _id: 0 }).sort({ observedAt: -1, eventId: 1 }).limit(Math.min(100, limit)).lean();
  }

  async listingObservations(token, { limit = 50, before = null } = {}) {
    const documents = await this.observationModel.find({ token, ...(before ? { observedAt: { $lt: before } } : {}) })
      .select({ _id: 0, token: 1, observedAt: 1, eventType: 1, contentFingerprint: 1,
        "snapshot.pricing": 1, "snapshot.publication": 1 })
      .sort({ observedAt: -1 }).limit(Math.min(100, limit)).lean();
    return documents.map((item) => ({
      token: item.token, observedAt: item.observedAt, type: item.eventType,
      contentFingerprint: item.contentFingerprint,
      price: item.snapshot?.pricing?.price ?? null,
      pricePerMeter: item.snapshot?.pricing?.pricePerMeter ?? null,
      publication: item.snapshot?.publication ?? null,
    }));
  }

  async propertyLinks(token, { limit = 20 } = {}) {
    return this.propertyLinkModel.find({ tokens: token }).select({ _id: 0 })
      .sort({ updatedAt: -1 }).limit(Math.min(50, limit)).lean();
  }

  async collectionSummary(since) {
    const [events, links] = await Promise.all([
      this.activityModel.aggregate([
        { $match: { observedAt: { $gte: since } } },
        { $group: { _id: { type: "$type", token: "$token" }, observations: { $sum: 1 } } },
        { $group: { _id: "$_id.type", advertisements: { $sum: 1 }, observations: { $sum: "$observations" } } },
      ]).option({ maxTimeMS: 5_000 }),
      this.propertyLinkModel.aggregate([
        { $match: { updatedAt: { $gte: since } } },
        { $group: { _id: { status: "$status", relation: "$relation" }, count: { $sum: 1 } } },
      ]).option({ maxTimeMS: 5_000 }),
    ]);
    return { since, events, links, verifiedUniqueApartmentCount: null,
      identityStatus: "unresolved-unless-independently-verified", historySource: "listing-activities-since-rollout" };
  }

  async recordPossiblePropertyLinks(listing) {
    if (!this.mongo || (listing.images || []).length < 2) return;
    const candidates = await this.listingModel.find({
      token: { $ne: listing.token }, subcategory: listing.subcategory,
      "property.area": listing.property?.area,
      "images.url": { $in: listing.images.slice(0, 20).map((image) => image.url) },
    }).select({ token: 1, subcategory: 1, property: 1, "images.url": 1, lifecycle: 1 })
      .limit(10).maxTimeMS(2_000).lean();
    const links = candidates.map((candidate) => possiblePropertyLink(listing, candidate)).filter(Boolean);
    if (links.length) await this.propertyLinkModel.bulkWrite(links.map((link) => ({ updateOne: {
      filter: { linkId: link.linkId }, update: { $setOnInsert: link }, upsert: true,
    } })), { ordered: false });
  }

  async upsertListing(listing, runId, transaction = null) {
    const existing = transaction ? transaction.existing : await this.loadListing(listing.token);
    assertIdentity(listing, existing);
    const changed = !existing || existing.contentFingerprint !== listing.contentFingerprint;
    const merged = {
      ...listing,
      firstSeenAt: existing?.firstSeenAt || listing.firstSeenAt,
      lastSeenAt: listing.lastSeenAt,
      lifecycle: {
        ...listing.lifecycle,
        status: "active",
        lastDiscoveredAt: listing.lastSeenAt,
        lastConfirmedRunId: runId,
        consecutiveMisses: 0,
        removedAt: null,
        removalReason: null,
        lastReconciledCycleId: existing?.lifecycle?.lastReconciledCycleId || null,
      },
    };
    // Contact enrichment writes independently, including while a crawl is
    // running. Do not copy its state into the public cache or history.
    for (const key of ["contactPhone", "contactFetchedAt", "contactLeaseId", "contactRetryAt"]) delete merged[key];
    const observation = changed ? {
        token: merged.token,
        observedAt: merged.lastSeenAt,
        runId,
        eventType: existing ? "changed" : "created",
        contentFingerprint: merged.contentFingerprint,
        snapshot: merged,
      } : null;
    const persist = async (session = null) => {
      const options = { upsert: true, runValidators: true, ...(session ? { session } : {}) };
      if (merged.source.provider === "kashano") {
        await this.listingModel.replaceOne(identityFilter(merged), merged, options);
      } else {
        await this.listingModel.updateOne(identityFilter(merged), { $set: merged }, options);
      }
      if (observation) await this.observationModel.updateOne(
        {
          token: observation.token,
          observedAt: observation.observedAt,
          contentFingerprint: observation.contentFingerprint,
          eventType: observation.eventType,
        },
        { $setOnInsert: observation },
        { upsert: true, runValidators: true, ...(session ? { session } : {}) },
      );
      await this.writeListingActivities(listingActivities(existing, merged, runId), session);
    };
    // A worker with its own checkpoint transaction owns commit, retries and cache invalidation.
    if (transaction) {
      await persist(transaction.session);
      return { listing: merged, changed, existed: Boolean(existing) };
    }
    await this.mongoOperation("listing.upsert", async () => {
      if (this.mongo?.connection?.transaction) {
        await this.mongo.connection.transaction((session) => persist(session));
      } else await persist();
    });
    this.totalListingCount += existing ? 0 : 1;
    this.cacheListing(plain(merged));
    if (!existing) await this.recordPossiblePropertyLinks(merged).catch((error) => {
      this.logger.warn("listing.property-link.deferred", "Possible property link lookup failed; listing remains identity-unresolved", {
        token: merged.token, errorCode: error.code || "property-link-query-failed",
      });
    });
    return { listing: plain(merged), changed, existed: Boolean(existing) };
  }

  async confirmListingSeen(token, runId, observedAt = new Date().toISOString()) {
    const existing = await this.loadListing(token);
    if (!existing || (existing.source && existing.source.provider !== "divar")) return null;
    const merged = {
      ...existing,
      lastSeenAt: observedAt,
      lifecycle: {
        ...existing.lifecycle,
        status: "active",
        lastDiscoveredAt: observedAt,
        lastConfirmedRunId: runId,
        consecutiveMisses: 0,
        removedAt: null,
        removalReason: null,
      },
    };
    const persist = async (session = null) => {
      await this.listingModel.updateOne({ token }, { $set: { lifecycle: merged.lifecycle, lastSeenAt: observedAt } }, {
        runValidators: true, ...(session ? { session } : {}),
      });
      await this.writeListingActivities(listingActivities(existing, merged, runId, { confirmationOnly: true, observedAt }), session);
    };
    if (this.mongo?.connection?.transaction) await this.mongo.connection.transaction(persist);
    else await persist();
    this.cacheListing(plain(merged));
    return plain(merged);
  }

  async excludeListing(token, reason, runId, observedAt = new Date().toISOString()) {
    const existing = await this.loadListing(token);
    if (!existing || (existing.source && existing.source.provider !== "divar")) return null;
    const lifecycle = {
      ...existing.lifecycle,
      status: "removed",
      lastConfirmedRunId: runId,
      consecutiveMisses: Math.max(3, existing.lifecycle?.consecutiveMisses || 0),
      removedAt: existing.lifecycle?.removedAt || observedAt,
      removalReason: "policy",
    };
    await this.mongoOperation("listing.policy-exclude", () => this.listingModel.updateOne(
      { token },
      { $set: { lifecycle } },
      { runValidators: true },
    ));
    const merged = { ...existing, lifecycle };
    this.cacheListing(plain(merged));
    this.logger?.info("listing.policy-excluded", "Listing removed from the active personal feed", {
      token, reason, runId,
    });
    return plain(merged);
  }

  async reconcileLifecycle({ runId, observedTokens, completedAreaIds, removalThreshold = 3, now = new Date().toISOString() }) {
    const observed = new Set(observedTokens);
    const completed = new Set([...completedAreaIds].map(Number));
    const summary = { active: 0, notSeen: 0, possiblyRemoved: 0, removed: 0 };
    const scope = {
      ...divarScope,
      "crawlPartition.area.id": { $in: [...completed] },
      $or: [{ subcategory: apartmentSaleSubcategory }, { subcategory: null, "crawlPartition.expectedSubcategory": apartmentSaleSubcategory }],
    };
    const cachedOrStreamed = async function* (store) {
      const query = store.listingModel.find({
        ...scope,
        "lifecycle.lastReconciledCycleId": { $ne: runId },
        "lifecycle.lastConfirmedRunId": { $ne: runId },
        "lifecycle.removalReason": { $ne: "policy" },
      });
      if (typeof query?.select === "function" && typeof query?.lean === "function") {
        const cursor = query.select({
          _id: 0, token: 1, source: 1, contentFingerprint: 1, pricing: 1, lifecycle: 1,
          lastSeenAt: 1, subcategory: 1, "crawlPartition.area.id": 1, "crawlPartition.expectedSubcategory": 1,
        }).lean().cursor({ batchSize: 500 });
        for await (const listing of cursor) yield plain(listing);
        return;
      }
      for (const listing of store.listings.values()) yield listing;
    };
    for await (const listing of cachedOrStreamed(this)) {
      if (listing.source && listing.source.provider !== "divar") continue;
      const token = listing.token;
      const areaId = Number(listing.crawlPartition?.area?.id);
      if (!completed.has(areaId) || !inApartmentSaleSearch(listing) || observed.has(token) || listing.lifecycle?.removalReason === "policy" ||
          listing.lifecycle?.lastReconciledCycleId === runId || listing.lifecycle?.lastConfirmedRunId === runId) continue;
      const misses = (listing.lifecycle?.consecutiveMisses || 0) + 1;
      const status = nextLifecycleStatus(misses, removalThreshold);
      const merged = { ...listing, lifecycle: {
        ...listing.lifecycle, status, consecutiveMisses: misses,
        removedAt: status === "removed" ? listing.lifecycle?.removedAt || now : null,
        removalReason: status === "removed" ? "repeated-absence" : null,
        lastConfirmedRunId: listing.lifecycle?.lastConfirmedRunId ?? null,
        lastReconciledCycleId: runId,
      } };
      let matched = false;
      const persist = async (session = null) => {
        const result = await this.listingModel.updateOne({
          token, ...scope, "lifecycle.lastReconciledCycleId": { $ne: runId },
          "lifecycle.lastConfirmedRunId": { $ne: runId },
          "lifecycle.consecutiveMisses": listing.lifecycle?.consecutiveMisses || 0,
          "lifecycle.lastDiscoveredAt": listing.lifecycle?.lastDiscoveredAt || null,
        }, { $set: { lifecycle: merged.lifecycle } }, { runValidators: true, ...(session ? { session } : {}) });
        matched = Boolean(result.matchedCount);
        if (matched) await this.writeListingActivities(lifecycleActivities(listing, merged, runId, now), session);
      };
      if (this.mongo?.connection?.transaction) await this.mongo.connection.transaction(persist);
      else await persist();
      if (matched) {
        this.cacheListing(plain(merged));
        const updatedStatus = merged.lifecycle.status;
        summary[updatedStatus === "not-seen" ? "notSeen" : updatedStatus === "possibly-removed" ? "possiblyRemoved" : updatedStatus] += 1;
      }
    }
    return summary;
  }

  async compactHistory({ maxObservationsPerListing = 50 } = {}) {
    const oversized = await this.observationModel.aggregate([
      { $group: { _id: "$token", count: { $sum: 1 } } },
      { $match: { count: { $gt: maxObservationsPerListing } } },
    ]);
    let removedObservations = 0;
    for (const { _id: token } of oversized) {
      const old = await this.observationModel.find({ token }).sort({ observedAt: -1 })
        .skip(maxObservationsPerListing).select("_id").lean();
      if (old.length) await this.observationModel.deleteMany({ _id: { $in: old.map((item) => item._id) } });
      removedObservations += old.length;
    }
    return { compactedFiles: oversized.length, removedObservations, maxObservationsPerListing };
  }

  async readServiceState() {
    const document = await this.mongoOperation(
      "service-state.read",
      () => this.serviceStateModel.findOne({ key: "crawler" }).lean(),
    );
    if (!document) return null;
    const { _id, key, ...state } = plain(document);
    return state;
  }

  async saveServiceState(value) {
    const serviceState = { key: "crawler", ...value };
    const run = value.crawl?.runId ? {
      runId: value.crawl.runId,
      startedAt: value.crawl.startedAt,
      endedAt: value.crawl.endedAt,
      status: value.crawl.status,
      updatedAt: value.updatedAt,
      snapshot: value.crawl,
    } : null;
    const persist = async (session = null) => {
      const options = { upsert: true, runValidators: true, ...(session ? { session } : {}) };
      await this.serviceStateModel.replaceOne({ key: "crawler" }, serviceState, options);
      if (run) await this.crawlRunModel.replaceOne({ runId: run.runId }, run, options);
    };
    await this.mongoOperation("service-state.save", async () => {
      if (this.mongo?.connection?.transaction) {
        await this.mongo.connection.transaction((session) => persist(session));
      } else await persist();
    });
  }

  async queryCrawlRuns({ limit = 20 } = {}) {
    const documents = await this.crawlRunModel.find({}).sort({ startedAt: -1 }).limit(limit).lean();
    return documents.map(({ _id, ...document }) => plain(document));
  }

  async readModelState({ authoritativeOnly = false } = {}) {
    const active = await this.mongoOperation(
      "online-model.read",
      () => this.modelVersionModel.findOne({ kind: "online-ridge", status: "active" }).lean(),
    );
    this.onlineModelId = active?.modelId ?? null;
    this.onlineModelDate = active?.generatedAt ?? null;
    this.onlineModelCellSize = active?.artifact?.spatialCellSizeMeters;
    return active?.artifact || (authoritativeOnly ? null : super.readModelState());
  }

  async saveModelState(value, changes = null) {
    const version = value.locationModelVersion || "online-ridge-unknown";
    const conflict = () => Object.assign(new Error("The active online model changed during persistence"), { code: "online-model-conflict" });
    await this.mongoOperation("online-model.save", async () => {
      const active = await this.modelVersionModel.findOne({ kind: "online-ridge", status: "active" })
        .select({ modelId: 1, version: 1, generatedAt: 1 }).lean();
      if ((active?.modelId ?? null) !== (this.onlineModelId ?? null)
        || Number(active?.generatedAt ?? 0) !== Number(this.onlineModelDate ?? 0)) throw conflict();
      if (changes && active && (active.version !== version || this.onlineModelCellSize !== value.spatialCellSizeMeters)) throw conflict();
      const generatedAt = new Date(Math.max(Date.parse(value.updatedAt) || Date.now(), Number(this.onlineModelDate || 0) + 1));
      const expected = { modelId: active?.modelId, status: "active", generatedAt: this.onlineModelDate };
      if (active?.version === version) {
        const fields = {
          generatedAt,
          dataset: { count: value.models?.["global:sale"]?.count || 0 },
          metrics: { modelCount: Object.keys(value.models || {}).length },
        };
        const safePath = (key) => /^[A-Za-z0-9_:-]+$/.test(key);
        if (changes && this.onlineModelId === active.modelId
          && changes.modelKeys.every(safePath) && changes.fingerprints.every(safePath)) {
          fields["artifact.updatedAt"] = value.updatedAt;
          for (const key of changes.modelKeys) fields[`artifact.models.${key}`] = value.models[key];
          for (const key of changes.fingerprints) fields[`artifact.seenFingerprints.${key}`] = value.seenFingerprints[key];
        } else {
          fields.artifact = value;
        }
        const updated = await this.modelVersionModel.updateOne(
          expected, { $set: fields },
          { runValidators: true },
        );
        if (!updated.matchedCount) throw conflict();
        this.onlineModelId = active.modelId;
      } else {
        const newModelId = `online-${version}-${Date.now()}`;
        await mongoose.connection.transaction(async (session) => {
          if (active && !(await this.modelVersionModel.updateOne(
            expected,
            { $set: { status: "archived", archivedAt: new Date() } },
            { session },
          )).matchedCount) throw conflict();
          await this.modelVersionModel.create([{
            modelId: newModelId,
            kind: "online-ridge",
            version,
            status: "active",
            generatedAt,
            promotedAt: new Date(),
            archivedAt: null,
            parentModelId: active?.modelId || null,
            trainingRunId: null,
            dataset: { count: value.models?.["global:sale"]?.count || 0 },
            metrics: { modelCount: Object.keys(value.models || {}).length },
            artifact: value,
          }], { session });
        });
        this.onlineModelId = newModelId;
      }
      this.onlineModelDate = generatedAt;
      this.onlineModelCellSize = value.spatialCellSizeMeters;
    });
    // JSON remains a compatibility snapshot, never the authoritative model.
    await super.saveModelState(value);
  }

  async persistScoringGeneration(documents) {
    const runId = randomUUID();
    const modelId = randomUUID();
    return this.mongoOperation("scoring-generation.publish", () => persistScoringGeneration(documents, {
      connection: this.mongo?.connection || mongoose.connection,
      modelVersionModel: this.modelVersionModel,
      trainingRunModel: this.trainingRunModel,
      listingScoreModel: this.listingScoreModel,
      driftMetricModel: this.driftMetricModel,
      runId,
      modelId,
    }));
  }

  async latestScoredListings({ limit = 0 } = {}) {
    const active = await this.mongoOperation("scores.active-model", () =>
      this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ modelId: 1, version: 1, generatedAt: 1, metrics: 1 }).lean());
    if (!active) return { model: null, listings: [] };
    const scores = await this.mongoOperation("scores.latest", () => {
      // Projection keeps the active-score read small. allowDiskUse is a safe
      // fallback during rolling deploys before active_score_rank is installed.
      let query = this.listingScoreModel.find({ modelId: active.modelId })
        .select({
          _id: 0,
          token: 1, rank: 1, recommendation: 1, dealValue: 1, confidence: 1,
          risk: 1, band: 1, propertyQuality: 1,
          "snapshot.token": 1,
          "snapshot.rank": 1,
          "snapshot.title": 1,
          "snapshot.neighborhood": 1,
          "snapshot.url": 1,
          "snapshot.asking": 1,
          "snapshot.property": 1,
          "snapshot.amenities": 1,
          "snapshot.scores": 1,
          "snapshot.valuation": 1,
        })
        .sort({ rank: 1 })
        .allowDiskUse(true)
        .lean();
      if (limit > 0) query = query.limit(limit);
      return query;
    });
    // Early imports kept only valuation/evidence in the snapshot. The indexed
    // score and listing documents still supply the actual score and features.
    const incomplete = scores.filter(({ snapshot }) =>
      !snapshot?.property || !snapshot.amenities || !snapshot.asking || !snapshot.title || !snapshot.neighborhood);
    const listingsByToken = new Map();
    const featuresByToken = new Map();
    for (let start = 0; start < incomplete.length; start += 500) {
      const tokens = incomplete.slice(start, start + 500).map((item) => item.token);
      const documents = await this.mongoOperation("scores.listing-features", () =>
        this.listingModel.find({ token: { $in: tokens } }, {
          _id: 0, token: 1, title: 1, neighborhood: 1, url: 1, subcategory: 1,
          property: 1, amenities: 1, pricing: 1, coordinates: 1, quality: 1, lifecycle: 1,
        }).maxTimeMS(2_000).lean());
      for (const item of documents) listingsByToken.set(item.token, item);
      for (const item of cleanListings(documents).records) featuresByToken.set(item.token, item);
    }
    const listings = scores.map((item) => {
      const snapshot = item.snapshot || {};
      const listing = listingsByToken.get(item.token);
      const features = featuresByToken.get(item.token);
      return {
        ...snapshot,
        token: item.token, rank: item.rank,
        title: snapshot.title || listing?.title || item.token,
        neighborhood: snapshot.neighborhood || listing?.neighborhood,
        url: snapshot.url || listing?.url,
        property: snapshot.property ?? features?.property,
        amenities: snapshot.amenities ?? features?.amenities,
        asking: snapshot.asking ?? features?.pricing ?? {
          askingPrice: listing?.pricing?.price, askingPricePerMeter: listing?.pricing?.pricePerMeter,
        },
        valuation: snapshot.valuation || {},
        scores: {
          recommendation: item.recommendation, dealValue: item.dealValue, confidence: item.confidence,
          risk: item.risk, propertyQuality: item.propertyQuality, band: item.band, ...snapshot.scores,
        },
      };
    });
    return { model: plain(active), listings };
  }

  async activeScoringVersion() {
    const active = await this.mongoOperation("scenario.source-version", () =>
      this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ _id: 0, version: 1 }).lean());
    return active?.version;
  }

  async scoredListingSnapshot(token, { modelId = null } = {}) {
    let selectedModelId = modelId;
    if (!selectedModelId) {
      const active = await this.mongoOperation("scores.active-model", () =>
        this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
          .select({ modelId: 1 }).lean());
      selectedModelId = active?.modelId || null;
    }
    if (!selectedModelId) return null;
    const score = await this.mongoOperation("scores.listing-snapshot", () =>
      this.listingScoreModel.findOne({ modelId: selectedModelId, token })
        .select({ _id: 0, snapshot: 1 }).lean());
    return score?.snapshot ? plain(score.snapshot) : null;
  }

  async listingValuation(token, { queryMaxTimeMs = 2_000 } = {}) {
    const [active, listing] = await this.mongoOperation("valuation.context", () => Promise.all([
      this.modelVersionModel.findOne({ kind: "batch-price", status: "active" })
        .select({ modelId: 1, version: 1, generatedAt: 1, metrics: 1 }).maxTimeMS(queryMaxTimeMs).lean(),
      this.listingModel.findOne({ token }).select({ lastSeenAt: 1, lifecycle: 1, quality: 1 }).maxTimeMS(queryMaxTimeMs).lean(),
    ]));
    if (!listing) return { token, valuationStatus: "missing-listing", scoringStatus: "missing-listing",
      estimatedPrice: null, estimatedPricePerMeter: null };
    if (!active) return { token, valuationStatus: "no-active-model", scoringStatus: "not-ready",
      estimatedPrice: null, estimatedPricePerMeter: null, dataFreshness: listing.lifecycle?.detailFetchedAt || null, quality: listing.quality };
    const score = await this.mongoOperation("valuation.score", () =>
      this.listingScoreModel.findOne({ modelId: active.modelId, token })
        .select({ scoringVersion: 1, generatedAt: 1, recommendation: 1, confidence: 1, risk: 1,
          propertyQuality: 1, snapshot: 1 }).maxTimeMS(queryMaxTimeMs).lean());
    if (!score) return { token,
      valuationStatus: listing.quality?.outcome === "history-only" ? "insufficient-market-data" : "unavailable",
      scoringStatus: "not-ready", estimatedPrice: null, estimatedPricePerMeter: null,
      modelId: active.modelId, modelVersion: active.version, dataFreshness: listing.lifecycle?.detailFetchedAt || null, quality: listing.quality };
    const generatedAt = score.generatedAt || active.generatedAt;
    const evidence = describeListingEvidence(listing, { ...score, generatedAt });
    if (evidence.score.status === "insufficient-data") return { token, valuationStatus: "insufficient-market-data", scoringStatus: "not-ready",
      estimatedPrice: null, estimatedPricePerMeter: null, modelId: active.modelId, modelVersion: active.version,
      dataFreshness: evidence.lastDetailCheckAt, quality: listing.quality };
    const stale = evidence.score.status !== "available";
    return {
      token,
      valuationStatus: stale ? "stale" : "available",
      modelId: active.modelId,
      modelVersion: active.version,
      scoreVersion: score.scoringVersion,
      estimatedPrice: score.snapshot?.valuation?.predictedPrice ?? null,
      estimatedPricePerMeter: score.snapshot?.valuation?.predictedPricePerMeter ?? null,
      confidence: score.confidence,
      recommendation: score.recommendation,
      risk: score.risk,
      propertyQuality: score.propertyQuality,
      dataFreshness: evidence.lastDetailCheckAt,
      lastSeenAt: evidence.lastSeenAt,
      lastObservedChangeAt: evidence.lastObservedChangeAt,
      generatedAt,
      quality: listing.quality,
      comparableDataQuality: score.snapshot?.evidence?.comparableDataQuality
        ?? active.metrics?.scoring?.valuationValidation ?? null,
      scoringStatus: stale ? "stale-experimental" : "available-experimental",
      disclaimer: "Experimental market estimate; not a guaranteed valuation or investment advice.",
    };
  }

  async listingScoreHistory(token, { limit = 50 } = {}) {
    return this.mongoOperation("scores.history", () =>
      this.listingScoreModel.find({ token }).sort({ generatedAt: -1 }).limit(limit).lean());
  }

  async queryModelVersions({ kind, limit = 50 } = {}) {
    return this.mongoOperation("models.query", () =>
      this.modelVersionModel.find(kind ? { kind } : {}).sort({ generatedAt: -1 }).limit(limit).lean());
  }

  async queryTrainingRuns({ limit = 50 } = {}) {
    return this.mongoOperation("training-runs.query", () =>
      this.trainingRunModel.find({}).sort({ startedAt: -1 }).limit(limit).lean());
  }

  async queryDriftMetrics({ limit = 50 } = {}) {
    return this.mongoOperation("drift.query", () =>
      this.driftMetricModel.find({}).sort({ evaluatedAt: -1 }).limit(limit).lean());
  }

  async promoteModel(modelId) {
    return this.mongoOperation("models.promote", () => promoteModel(modelId, {
      connection: this.mongo?.connection || mongoose.connection,
      modelVersionModel: this.modelVersionModel,
    }));
  }

  async rollbackModel(kind) {
    return this.mongoOperation("models.rollback", () => rollbackModel(kind, {
      connection: this.mongo?.connection || mongoose.connection,
      modelVersionModel: this.modelVersionModel,
    }));
  }

  async flush() {
    // MongoDB is authoritative. Building the 40+ MB compatibility snapshot in
    // the HTTP process blocks the event loop, so the scoring worker refreshes
    // it off-thread immediately before a scoring generation.
    return { source: "mongodb", snapshot: "deferred-to-scoring-worker" };
  }

  async close() {
    await mongoose.disconnect();
  }
}
