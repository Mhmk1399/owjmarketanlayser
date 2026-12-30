import { getNodeById } from "../locations/hierarchy.js";
import { hasDealComponents } from "./scoringWorkshopModel.js";
import { buildScoringWorkshop } from "../api/scoringViews.js";
import { catalogId } from "../storage/combinedCatalog.js";
import { scenarioFacts } from "./scenarioFields.js";
import { calculateSavedScenario } from "./scenarioService.js";

const projectedFields = {
  title: 1, description: 1, subcategory: 1, city: 1, district: 1, neighborhood: 1,
  property: 1, propertyDetails: 1, pricing: 1, amenities: 1, lifecycle: 1,
  coordinates: 1, quality: 1, resolvedLocation: 1, advertiserType: 1, imageCount: 1,
};

export async function prepareWorkshop(store, document) {
  const workshop = buildScoringWorkshop(document);
  const snapshots = new Map(workshop.listings.map(row => [row.token, row]));
  const listings = [];
  const coverage = {};
  const fromPool = typeof store.scenarioRows === "function";
  if (snapshots.size) {
    // The catalog cursor enforces active-feed and phone coverage before
    // this join. Do not fetch a private record for any workshop request.
    const rows = fromPool ? await store.scenarioRows(projectedFields) : document.listings;
    for await (const row of rows) {
      const snapshot = snapshots.get(row?.token);
      if (!snapshot || row.quality?.outcome === "history-only") continue;
      const { scores } = snapshot;
      if ([scores.recommendation, scores.risk, scores.confidence].some(score => score < 0 || score > 100)
          || (!Number.isFinite(scores.dealValue) && !hasDealComponents(scores))) continue;
      const facts = scenarioFacts(row, snapshot, fromPool);
      if (!facts.province && row.resolvedLocation?.provinceId != null) {
        const node = getNodeById(row.resolvedLocation.provinceId);
        if (node?.type === "1") facts.province = node.name;
      }
      for (const key of Object.keys(facts)) coverage[key] = (coverage[key] || 0) + 1;
      listings.push({ ...snapshot, facts, catalogId: row._id ? catalogId(row) : undefined });
    }
  }
  const aggregateDealCount = listings.filter(row => !hasDealComponents(row.scores)).length;
  return { ...workshop, listings, total: listings.length, aggregateDealCount, coverage };
}

// Scope cached inputs and rankings to a single active score read. The usual
// 15 second snapshot refresh also picks up changes in the underlying files.
export function scenarioWorkshop(store) {
  const snapshots = new WeakMap();
  function prepare(document) {
    if (!snapshots.has(document)) {
      const input = prepareWorkshop(store, document).catch(error => {
        snapshots.delete(document);
        throw error;
      });
      snapshots.set(document, { input, rankings: new Map() });
    }
    return snapshots.get(document);
  }

  return {
    load: document => prepare(document).input,
    async calculate(document, scenario) {
      const { input, rankings } = prepare(document);
      const workshop = await input;
      const key = JSON.stringify([scenario.scenarioId, scenario.updatedAt, scenario.config]);
      if (rankings.has(key)) return rankings.get(key);
      const result = calculateSavedScenario(document, scenario, workshop);
      // Do not retain copies of listing descriptions, facts or per-field
      // contributions in each cached ranking.
      const ranking = {
        ...result,
        rows: result.rows.map(({ token, scenario, scores }) => ({
          token, scores: { confidence: scores.confidence, risk: scores.risk },
          scenario: { ...scenario, property: { score: scenario.property.score } },
        })),
      };
      rankings.set(key, ranking);
      while (rankings.size > 8) rankings.delete(rankings.keys().next().value);
      return ranking;
    },
  };
}

export function previewScenario(document, workshop, config, admin) {
  const result = calculateSavedScenario(document, { config }, workshop);
  return {
    scoringVersion: workshop.scoringVersion, generatedAt: workshop.generatedAt, coverage: workshop.coverage,
    total: workshop.total, matched: result.rows.length, summary: result.summary,
    neighborhoods: Object.values(result.neighborhoods),
    listings: result.rows.slice(0, 100).map(row => ({
      token: admin ? row.token : row.catalogId, rank: row.scenario.rank,
      title: row.title, neighborhood: row.neighborhood, score: row.scores.recommendation,
      recommendation: row.scenario.recommendation, adjustment: row.scenario.adjustment,
      deal: row.scenario.dealValue, property: row.scenario.property.score,
      neighborhoodScore: row.scenario.neighborhoodScore, risk: row.scores.risk, confidence: row.scores.confidence,
    })),
  };
}
