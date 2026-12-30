import { normalizeRules, scenarioFacts } from "./scenarioFields.js";
import { randomUUID } from "node:crypto";
import { buildScoringWorkshop } from "../api/scoringViews.js";
import {
  calculateScenario,
  DEFAULT_SCORING_CONFIG,
} from "./scoringWorkshopModel.js";

const NUMERIC_KEYS = Object.keys(DEFAULT_SCORING_CONFIG)
  .filter((key) => key !== "neighborhoodScores");

function invalidScenario(code, message) {
  return Object.assign(new Error(message), { status: 400, code });
}

function finiteInRange(value, minimum = -100, maximum = 100) {
  const numericInput = typeof value === "number" || (typeof value === "string" && value.trim());
  const number = numericInput ? Number(value) : NaN;
  if (!Number.isFinite(number)) {
    throw invalidScenario("invalid-scenario-config", "Scenario contains a non-numeric setting");
  }
  return Math.max(minimum, Math.min(maximum, number));
}

export function normalizeScenarioConfig(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw invalidScenario("invalid-scenario-config", "Scenario config must be an object");
  }
  const config = { rules: normalizeRules(input.rules) };
  for (const key of NUMERIC_KEYS) {
    config[key] = finiteInRange(Object.hasOwn(input, key) ? input[key] : DEFAULT_SCORING_CONFIG[key]);
  }
  if (!(config.strongThreshold > config.promisingThreshold
    && config.promisingThreshold > config.fairThreshold)) {
    throw invalidScenario("invalid-scenario-thresholds", "Scenario thresholds must be strictly descending");
  }
  const overrides = input.neighborhoodScores ?? {};
  if (typeof overrides !== "object" || Array.isArray(overrides) || Object.keys(overrides).length > 500) {
    throw invalidScenario("invalid-scenario-neighborhoods", "Expected up to 500 neighborhood scores");
  }
  config.neighborhoodScores = {};
  for (const [rawName, score] of Object.entries(overrides)) {
    const name = rawName.trim();
    if (!name || name.length > 120 || /[.\0]/.test(name) || name.startsWith("$")
        || ["__proto__", "prototype", "constructor"].includes(name) || Object.hasOwn(config.neighborhoodScores, name)) {
      throw invalidScenario("invalid-scenario-neighborhoods", "Invalid or duplicate neighborhood name");
    }
    config.neighborhoodScores[name] = finiteInRange(score, 0, 100);
  }
  return config;
}

export function scenarioDocument(input, scoringVersion, existing = null, now = new Date().toISOString()) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 100) {
    throw invalidScenario("invalid-scenario-name", "Scenario name must contain 2 to 100 characters");
  }
  return {
    scenarioId: existing?.scenarioId || randomUUID(),
    name,
    description: String(input?.description || "").trim().slice(0, 500),
    config: normalizeScenarioConfig(input?.config),
    sourceScoringVersion: String(scoringVersion || "unknown"),
    active: existing?.active ?? true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

export function calculateSavedScenario(scoredDocument, scenario, workshop) {
  let listings = workshop?.listings;
  if (!listings) {
    const source = new Map(scoredDocument.listings.map(row => [row?.token, row]));
    listings = buildScoringWorkshop(scoredDocument).listings.map(item =>
      ({ ...item, facts: scenarioFacts(source.get(item.token), item) }));
  }
  const calculated = calculateScenario(listings, scenario.config);
  return {
    scenarioId: scenario.scenarioId,
    name: scenario.name,
    description: scenario.description,
    sourceScoringVersion: scenario.sourceScoringVersion,
    currentScoringVersion: scoredDocument?.scoringVersion || "unknown",
    updatedAt: scenario.updatedAt,
    summary: calculated.summary,
    histogram: calculated.histogram,
    neighborhoods: calculated.neighborhoods,
    rows: calculated.rows,
  };
}

export const scenarioConfigKeys = NUMERIC_KEYS;
