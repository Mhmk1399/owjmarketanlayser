import test from "node:test";
import assert from "node:assert/strict";
import { buildDashboardPayload } from "../src/api/dashboard.js";

test("a current run without completeness cannot inherit a previous search's complete result", () => {
  const payload = buildDashboardPayload({ crawl: { status: "completed", runId: "new" },
    analyticsDocument: { searchDiagnostics: { runId: "old", totalUniqueTokens: 10, partitions: [{ target: 20 }],
      completeness: { status: "complete", areaCoverage: 100 } } } });
  assert.deepEqual(payload.crawl.completeness, {});
  assert.equal(payload.crawl.discovered, 0);
  assert.equal(payload.areaCoverage.total, 0);
});

function listing(token, accuracy, overrides = {}) {
  return {
    token,
    subcategory: "buy-residential-apartment",
    neighborhood: "تجریش",
    crawlPartition: { area: { id: 61, name: "تجریش", slug: "tajrish" } },
    coordinates: accuracy === null
      ? { latitude: null, longitude: null, accuracy: null }
      : { latitude: 35.8, longitude: 51.4, accuracy },
    quality: { score: 100, missingFields: [] },
    property: { area: 100 },
    pricing: { price: 10_000_000_000, pricePerMeter: 100_000_000 },
    ...overrides,
  };
}

test("dashboard summary exposes actionable crawl and data-quality metrics", () => {
  const payload = buildDashboardPayload({
    now: "2026-08-19T00:00:00.000Z",
    crawl: {
      status: "completed",
      runId: "dashboard-run",
      startedAt: "2026-08-18T21:00:00.000Z",
      endedAt: "2026-08-18T23:00:00.000Z",
      areasTotal: 2,
      areasCompleted: 2,
      discovered: 18,
      processed: 18,
      successful: 17,
      failed: 1,
      contactEndpointAttempts: 0,
      retries: 2,
      skippedFresh: 4,
      completeness: { status: "partial", areaCoverage: 100, detailCoverage: 94.44 },
    },
    listings: [
      listing("exact", "exact"),
      listing("approximate", "approximate"),
      listing("missing", null),
      listing("rental", "exact", { subcategory: "rent-residential-apartment" }),
    ],
    analyticsDocument: {
      categoryScope: "buy-residential-apartment",
      onlineModels: {
        "global:sale": { count: 3, status: "collecting", minimumRequired: 30 },
        "area:one": { count: 3, status: "experimental-ready" },
      },
      spatialAreas: [{ published: true }, { published: false }],
      searchDiagnostics: {
        runId: "dashboard-run",
        queue: { targetCandidates: 20 },
        partitions: [
          { area: { id: 1, name: "الف", slug: "a" }, target: 10, discovered: 10, shortfall: 0 },
          { area: { id: 2, name: "ب", slug: "b" }, target: 10, discovered: 8, shortfall: 2 },
        ],
      },
    },
    recommendations: [{ token: "exact", score: 80, askingPrice: 10_000_000_000 }],
    recommendationAnalyses: new Map([["exact", {
      components: {
        modelValue: 90,
        comparableValue: 80,
        localMarketPosition: 70,
        confidence: 60,
        freshness: 50,
        completeness: 100,
      },
      nearby: { count: 12, radiusMeters: 2_000, subjectPricePercentile: 30 },
      prediction: {
        method: "online-ridge-experimental",
        scope: "global",
        modelSampleCount: 30,
        predictedPrice: 12_000_000_000,
        askingVsPredictionPct: -16.67,
        askingVsNearbyPct: -10,
      },
    }]]),
    scoredDocument: {
      scoringVersion: "location-value-score-v1",
      generatedAt: "2026-08-19T00:00:00.000Z",
      summary: { scoreDistribution: { median: 50 } },
      modelValidation: { medianAbsolutePercentageError: 20 },
      listings: [{ token: "exact", scores: { recommendation: 75 } }],
    },
  });

  assert.equal(payload.crawl.successRate, 94.44);
  assert.equal(payload.crawl.retries, 2);
  assert.equal(payload.crawl.skippedFresh, 4);
  assert.equal(payload.crawl.completeness.status, "partial");
  assert.equal(payload.overview.inScopeListings, 3);
  assert.equal(payload.overview.excludedOutOfScope, 1);
  assert.equal(payload.overview.candidateCoverage, 90);
  assert.equal(payload.locationQuality.coverage, 66.67);
  assert.equal(payload.locationQuality.exact, 1);
  assert.equal(payload.locationQuality.approximate, 1);
  assert.equal(payload.locationQuality.areaMatchRate, 100);
  assert.equal(payload.areaCoverage.withShortfall, 1);
  assert.equal(payload.areaCoverage.totalShortfall, 2);
  assert.equal(payload.model.readyAreaModelCount, 1);
  assert.equal(payload.recommendations.top[0].neighborhood, "تجریش");
  assert.equal(payload.recommendations.top[0].components.modelValue, 90);
  assert.equal(payload.recommendations.top[0].nearby.count, 12);
  assert.equal(payload.recommendations.top[0].prediction.modelSampleCount, 30);
  assert.equal(payload.scoring.available, true);
  assert.equal(payload.scoring.count, 1);
  assert.equal(payload.scoring.listings[0].scores.recommendation, 75);
});

test("dashboard replaces bounded totals with exact database metrics and labels mixed scope", () => {
  const payload = buildDashboardPayload({
    listings: [listing("cached", "exact")],
    databaseMetrics: {
      scope: { kind: "full-database", completeness: "complete", sampled: false, filtered: false },
      summary: {
        total: 1_200, inScopeListings: 1_000, completeListings: 800,
        averageInScopeQualityScore: 91.5, inScopeCoordinatesAvailable: 900,
        inScopeExactCoordinates: 700, inScopeApproximateCoordinates: 150,
        inScopeAreaChecks: 850, inScopeAreaMatches: 800,
      },
      classifications: { lifecycle: [{ key: "active", count: 1_100 }] },
      neighborhoods: [{ name: "synthetic", count: 100 }],
      priceDistribution: [{ bucketStart: 0, count: 10 }],
      recentActivity: [{ type: "created", observations: 2, listingCount: 2 }],
      scoring: { activeScoreCount: 900 },
      limits: { neighborhoods: 200 },
    },
  });
  assert.equal(payload.overview.storedListings, 1_200);
  assert.equal(payload.overview.inScopeListings, 1_000);
  assert.equal(payload.overview.excludedOutOfScope, 200);
  assert.equal(payload.locationQuality.coverage, 90);
  assert.equal(payload.metricsScope, "full-database-with-bounded-recommendations");
  assert.equal(payload.metricScopes.overview, "full-database");
  assert.equal(payload.metricScopes.recommendations, "bounded-recent-working-set");
  assert.equal(payload.marketDistribution.neighborhoods[0].count, 100);
});
