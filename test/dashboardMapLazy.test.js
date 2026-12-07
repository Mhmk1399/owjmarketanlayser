import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentUrl = new URL("../dashboard/src/NeshanListingMap.jsx", import.meta.url);

test("Neshan SDK and map config stay deferred until the map approaches the viewport", async () => {
  const source = await readFile(componentUrl, "utf8");

  assert.doesNotMatch(source, /^import\s+.+from\s+["']@neshan-maps-platform\/maplibre-sdk["']/m);
  assert.match(source, /import\(["']@neshan-maps-platform\/maplibre-sdk["']\)/);
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /rootMargin:\s*["']320px 0px["']/);
  assert.match(source, /!shouldLoad\) return undefined/);
  assert.match(source, /onClick=\{\(\) => setShouldLoad\(true\)\}/);
});
