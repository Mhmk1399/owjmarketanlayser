import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { databasePlan, validateAnalyticsDatabaseTarget } from "../src/storage/analyticsDatabasePlan.js";

test("database writes require an explicit name and production cannot fall back to JSON", () => {
  const run = (...args) => spawnSync(process.execPath, args, {
    env: { NODE_ENV: "production", DOTENV_CONFIG_PATH: "/dev/null", MONGODB_URI: "" },
    encoding: "utf8", timeout: 15_000,
  });
  const init = run("scripts/init-analytics-database.js", "--apply", "--backup-confirmed");
  assert.equal(init.status, 1);
  assert.match(init.stderr, /--apply requires --confirm-database/);
  const start = run("--input-type=module", "-e", "import { createStore } from './src/runtime/createStore.js'; await createStore({})");
  assert.equal(start.status, 1);
  assert.match(start.stderr, /MONGODB_URI is required in production/);
});

test("database plan covers every Analytics model and its declared indexes", () => {
  const plan = databasePlan();
  assert.equal(plan.models.length, 16);
  assert.equal(new Set(plan.models.map(({ collection }) => collection)).size, 16);
  assert.ok(plan.models.every(({ indexes }) => indexes.length > 0));
});

test("database target guard protects system, Web, and Chat databases", () => {
  for (const name of ["admin", "local", "owj_web", "owj-chat", "chat"]) {
    assert.throws(() => validateAnalyticsDatabaseTarget(name), /protected/);
  }
  assert.equal(
    validateAnalyticsDatabaseTarget("owj_market_analytics", "owj_market_analytics"),
    "owj_market_analytics",
  );
  assert.throws(
    () => validateAnalyticsDatabaseTarget("owj_market_analytics", "other"),
    /exactly match/,
  );
});
