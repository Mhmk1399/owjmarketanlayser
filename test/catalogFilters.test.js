import test from "node:test";
import assert from "node:assert/strict";
import { _catalogFilterHelpers } from "../src/api/server.js";

test("catalog accepts any selected area and rejects listings outside all selected areas", () => {
  const listing = {
    neighborhood: "قلهک", district: "منطقه ۳",
    crawlPartition: { area: { name: "قلهک", slug: "gholhak", municipalDistricts: [3] } },
    title: "خانه", token: "one", pricing: {}, property: {}, amenities: {}, quality: {}, lifecycle: {},
  };
  assert.equal(_catalogFilterHelpers.matchesListingQuery(
    listing, new URL("http://local/catalog?district=ونک&district=قلهک"),
  ), true);
  assert.equal(_catalogFilterHelpers.matchesListingQuery(
    listing, new URL("http://local/catalog?district=ونک&district=تجریش"),
  ), false);
});

test("score filters target scenario recommendation while confidence and risk use model evidence", () => {
  const row = {
    scenario: { recommendation: 78, band: "promising" },
    scores: { recommendation: 55, confidence: 72, risk: 20, band: "fair" },
  };
  const accepted = new URL("http://local/catalog?minScore=70&scoreBand=promising&minConfidence=70&maxRisk=25");
  assert.equal(_catalogFilterHelpers.matchesScoreQuery(row, accepted, { scenario: true }), true);
  assert.equal(_catalogFilterHelpers.matchesScoreQuery(row, accepted, { scenario: false }), false);
});

test("scenario filters exclude files with missing measurements and retain genuine zeroes", () => {
  const listing = { pricing: {}, property: {}, amenities: {}, lifecycle: {} };
  const score = { scenario: {}, scores: {} };
  for (const parameter of ["maxPrice", "maxPricePerMeter", "maxArea", "minRooms", "minYear"]) {
    const url = new URL(`http://local/catalog?${parameter}=0`);
    assert.equal(_catalogFilterHelpers.matchesListingQuery(listing, url), false, parameter);
  }
  for (const parameter of ["minScore", "maxScore", "minConfidence", "maxRisk"]) {
    const url = new URL(`http://local/catalog?${parameter}=0`);
    assert.equal(_catalogFilterHelpers.matchesScoreQuery(score, url, { scenario: true }), false, parameter);
  }
  const studio = { ...listing, property: { rooms: 0 } };
  assert.equal(_catalogFilterHelpers.matchesListingQuery(studio, new URL("http://local/catalog?minRooms=0")), true);
  const scored = { scenario: { recommendation: 0 }, scores: { confidence: 0, risk: 0 } };
  assert.equal(_catalogFilterHelpers.matchesScoreQuery(scored,
    new URL("http://local/catalog?maxScore=0&minConfidence=0&maxRisk=0"), { scenario: true }), true);
});
