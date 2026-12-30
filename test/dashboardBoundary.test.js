import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import * as scoring from "../src/scoring/scoringWorkshopModel.js";
import * as listingText from "../src/utils/listingText.js";

test("the deployment packages contain backend code only", async () => {
  for (const path of ["../package.json", "../kashano/package.json"]) {
    const pkg = JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
      assert.doesNotMatch(name, /^(?:react|react-dom|vite|next|leaflet|maplibre-gl|@neshan-maps-platform\/.*)$/);
    }
  }
  for (const root of ["src", "kashano", "scripts"]) {
    const dir = fileURLToPath(new URL("../" + root, import.meta.url));
    for (const filename of await readdir(dir, { recursive: true })) {
      if (filename.includes("node_modules")) continue;
      assert.doesNotMatch(filename, /\.(?:jsx|tsx|css|html|webmanifest|woff2?|ttf)$/i);
      if (!/\.[cm]?js$/.test(filename)) continue;
      const source = await readFile(join(dir, filename), "utf8");
      assert.doesNotMatch(source,
        /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*)["'](?:[^"']*\/dashboard\/|(?:react|react-dom|vite|@neshan-maps-platform)(?:\/|["']))/,
        join(root, filename));
    }
  }
});

test("scoring defaults and title cleanup remain available to the backend", () => {
  const rows = [{ token: "sample", scores: { dealValue: 90, confidence: 90, risk: 5 } }];
  const defaults = scoring.calculateScenario(rows);
  assert.deepEqual(defaults, scoring.calculateScenario(rows, scoring.DEFAULT_SCORING_CONFIG));
  assert.notDeepEqual(defaults.rows, scoring.calculateScenario(rows, scoring.LEGACY_SCORING_CONFIG).rows);
  assert.equal(listingText.listingTitle("آپارتمان | کاشانو"), "آپارتمان");
});
