import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { PublicCrawler } from "../src/collector/publicCrawler.js";
import { TEHRAN_FOCUS_AREAS } from "../src/collector/tehranAreas.js";
import { JsonMarketStore } from "../src/storage/jsonStore.js";

test("fallback cycles count absence per verified area, including shared and recovered details", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "owj-fallback-cycle-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const paths = Object.fromEntries(["listings", "listingRecords", "analytics", "observations", "serviceState"]
    .map(key => [key, path.join(root, key)]));
  const logger = { info() {}, warn() {}, error() {}, debug() {} };
  const store = new JsonMarketStore({ ...paths, data: root }, logger);
  await store.init();
  const areas = TEHRAN_FOCUS_AREAS.slice(0, 3);
  for (const area of areas) {
    await store.upsertListing({ token: String(area.id), firstSeenAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(), contentFingerprint: "a".repeat(64),
      crawlPartition: { area, category: "buy-apartment", expectedSubcategory: "buy-residential-apartment" },
    }, "seed");
  }
  await store.upsertListing({ token: "rental", subcategory: "rent-residential-apartment",
    crawlPartition: { area: areas[2] }, contentFingerprint: "b".repeat(64) }, "seed");
  const config = { serviceRoot: root, retention: {}, crawl: {
    maxRequestsPerRun: 200, maxRequestsPerMinute: 50, listingsPerArea: 8, maxListings: 24,
    maxAreas: 3, maxSearchIterations: 10, maxSearchStalls: 3, detailConcurrency: 1,
    retryMaxAttempts: 1, recoveryAttempts: 1, recoveryMaxItems: 3, removalMissThreshold: 3,
  } };
  const crawler = new PublicCrawler({ config, store, logger,
    analytics: { publicSnapshot: () => ({}), recommendations: () => [] } });
  // Only the external discovery and individual detail operations are fixtures.
  // Exercise the actual full-run controller, duplicate handling, retry queue and disk writes.
  const response = body => ({ status: () => 200, json: async () => body });
  let malformedPagination = false;
  crawler.createContext = async () => {
    crawler.context = { newPage: async () => ({ close: async () => {} }), close: async () => {} };
    crawler.publicPostRequest = {
      get: async () => response(areas),
      post: async (_url, { data }) => {
        const areaId = Number(data.search_data.form_data.data.districts.repeated_string.value[0]);
        const tokens = areaId === areas[2].id ? [] : ["shared"];
        return response({ list_widgets: tokens.map(token => ({ widget_type: "POST_ROW", data: { token } })),
          pagination: malformedPagination ? {} : { has_next_page: false } });
      },
      dispose: async () => {},
    };
  };
  let recoverySucceeds = false;
  crawler.processListing = async (_page, listing, _worker, { recovery }) => {
    assert.equal(listing.token, "shared");
    if (!recovery) { crawler.state.processed += 1; crawler.state.failed += 1; }
    if (recovery && recoverySucceeds) { crawler.state.successful += 1; return { success: true }; }
    return { success: false };
  };
  const persisted = async area => JSON.parse(await fs.readFile(path.join(paths.listingRecords, area.id + ".json"), "utf8")).lifecycle;
  for (let i = 1; i <= 3; i++) {
    await crawler.run();
    assert.equal(crawler.state.completeness.status, "partial", crawler.state.error);
    assert.equal(crawler.state.areasCompleted, 1);
    assert.equal((await persisted(areas[0])).status, "active");
    assert.equal((await persisted(areas[1])).consecutiveMisses, 0);
    assert.equal((await persisted(areas[2])).status, ["not-seen", "possibly-removed", "removed"][i - 1]);
    assert.equal(store.getListing("rental").lifecycle.status, "active");
  }
  recoverySucceeds = true;
  await crawler.run();
  assert.equal(crawler.state.completeness.status, "complete", crawler.state.error);
  assert.equal((await persisted(areas[0])).consecutiveMisses, 1);
  assert.equal((await persisted(areas[1])).status, "not-seen");

  malformedPagination = true;
  await crawler.run();
  assert.equal(crawler.state.failed, 0);
  assert.equal(crawler.state.completeness.status, "partial");
  assert.equal(crawler.state.areasCompleted, 0);
  assert.equal((await persisted(areas[0])).consecutiveMisses, 1);

  crawler.createPublicRequestContext = crawler.createContext;
  config.crawl.targetedListingsPerArea = 4;
  const short = {};
  await crawler.runTargetedArea(areas[0], short);
  assert.equal(short.status, "failed");
  assert.equal(crawler.state.completeness.status, "partial");
  config.crawl.targetedListingsPerArea = 1;
  const bounded = {};
  await crawler.runTargetedArea(areas[0], bounded);
  assert.equal(bounded.status, "completed");
  assert.equal(crawler.state.completeness.status, "complete");
});
