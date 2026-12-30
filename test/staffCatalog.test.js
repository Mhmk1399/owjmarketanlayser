import test from "node:test";
import assert from "node:assert/strict";
import { rasterType, catalogPhoto, catalogPhotoUrl, parseCatalogRequest, staffListing, staffScoreDetail } from "../src/api/staffCatalog.js";
import { classifyAnalyticsRequest } from "../src/security/authorization.js";
import { WebIdentityClient } from "../src/security/webIdentityClient.js";
import { defaultAreas } from "../kashano/feed.js";
import regions from "../src/kashano/districts.json" with { type: "json" };

const id = "p_" + "1".repeat(24);

test("each configured Kashano neighborhood maps to exactly one Tehran district", () => {
  const ids = Object.values(regions).flat();
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(new Set(ids), new Set(defaultAreas.keys()));
  assert.ok(regions[14].includes(585));
  assert.ok(regions[8].includes(413));
});

test("catalog references authenticate for all reads and reject malformed photo paths", () => {
  for (const path of ["/api/catalog", "/api/catalog/" + id, "/api/catalog/" + id + "/matches",
    "/api/catalog/" + id + "/photos/0", "/score-details/" + id]) {
    assert.equal(classifyAnalyticsRequest("GET", path).requiredScope, "analytics:catalog");
  }
  for (const path of ["/x/photos/-1", "/x/photos/100", "/x/photos/0/y", "/x/matches/y", "/x%2ftoken"]) {
    assert.equal(parseCatalogRequest(new URL("https://example.test/api/catalog" + path)), null);
  }
});

test("staff projection hides provenance and only removes branding from Persian property descriptions", () => {
  const row = {
    _id: id.slice(2), token: "A", title: "ملک | دیوار", source: { provider: "divar", externalId: "A" },
    description: "دیوار اتاق رنگ شده است https://divar.ir/v/A", coordinates: { source: "divar", latitude: 35.1 },
    publication: { source: "first-seen-fallback", at: "2026-02-01" },
    quality: { outcome: "history-only", reasons: ["kashano-pending-review"] },
    listingEvidence: { run: { id: "sensitive" }, score: { status: "unavailable" } },
    extraction: { source: "divar" }, marketScore: { token: "A", recommendation: 90 },
    url: "https://divar.ir/v/A", images: [{ url: "https://s100.divarcdn.com/photo.jpg" }],
  };
  const clean = staffListing(row);
  assert.equal(clean.title, "ملک");
  assert.equal(clean.description, "دیوار اتاق رنگ شده است");
  assert.equal(clean.token, id);
  assert.equal(clean.marketScore.token, id);
  assert.equal(clean.publication.firstSeenFallback, true);
  assert.doesNotMatch(JSON.stringify(clean), /divar|kashano|provider|sensitive|https:/i);
  assert.equal(staffListing(row, { admin: true }).source.provider, "divar");
  const detail = { listing: { token: "A", url: row.url, source: { qualityScore: 80 },
    evidence: { highestNearbyUrl: row.url, comparables: [{ token: "B", url: row.url },
      { token: "kashano_private-id", reason: "DIVAR_AUTH", images: ["https://s100.divarcdn.com/private.jpg"] }] } } };
  const score = staffScoreDetail(detail, id);
  assert.equal(score.listing.token, id);
  assert.equal(score.listing.source.qualityScore, 80);
  assert.equal(score.listing.evidence.comparables[0].token, "B");
  assert.doesNotMatch(JSON.stringify(score), /divar|kashano|private/i);
  assert.equal(detail.listing.token, "A");
});

test("only stored HTTPS image locations on the correct host can supply a catalog photo", async () => {
  assert.equal(catalogPhotoUrl("http://pics.kashano.ir/photo.jpg?user=private", true).href,
    "https://pics.kashano.ir/photo.jpg");
  for (const url of ["https://pics.kashano.ir/photo.jpg", "https://divarcdn.com.example.com/p",
    "https://user@s100.divarcdn.com/p", "https://divarcdn.com:432/p", "file:///tmp/image"]) {
    assert.equal(catalogPhotoUrl(url, false), null);
  }
  const image = { url: "https://s100.divarcdn.com/full.webp", thumbnailUrl: "https://s100.divarcdn.com/small.webp" };
  const row = { images: [image] };
  const res = {
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(bytes) { this.data = bytes; },
  };
  assert.equal(await catalogPhoto(row, 0, true, null, null, res, async (url, opts) => {
    assert.equal(url.href, image.thumbnailUrl);
    assert.equal(opts.redirect, "error");
    return new Response("mock", { headers: { "content-type": "image/webp" } });
  }), true);
  assert.equal(res.headers["Cross-Origin-Resource-Policy"], "same-origin");
  assert.equal(res.data.toString(), "mock");
  for (const headers of [{ "content-type": "image/svg+xml" },
    { "content-type": "image/png", "content-length": 9000000 }]) {
    assert.equal(await catalogPhoto(row, 0, false, null, null, null, async () => new Response("mock", { headers })), false);
  }
  assert.equal(await catalogPhoto(row, 1, false, null, null, null, () => assert.fail()), false);
});

test("customer match contract keeps its small allowlist in both directions", async () => {
  let scope = "own", consultant = "مشاور نمونه";
  const match = { id: "b".repeat(24), score: 80, evidencePercent: 90, name: "نمونه", reasons: ["آسانسور"] };
  const client = new WebIdentityClient({
    exchangeUrl: "https://owj.test/api/internal/v1/analytics/exchange", serviceToken: "fixture", statusUrl: "https://owj.test/status",
    fetchImpl: async (url, opts) => {
      assert.equal(url, "https://owj.test/api/internal/v1/analytics/customer-matches");
      assert.deepEqual(JSON.parse(opts.body).listing.amenities, { pool: true, elevator: false });
      assert.doesNotMatch(opts.body, /token|owner|phone|source|private/i);
      return Response.json({ version: 1, scope, matches: [{ ...match, consultant, phone: "private" }], truncated: false });
    },
  });
  const request = { subject: "a".repeat(24), listing: {
    token: "private", contact: { phone: "private" }, amenities: { pool: true, elevator: false, owner: "private" },
  } };
  assert.deepEqual((await client.customerMatches(request)).matches, [match]);
  scope = "team";
  assert.deepEqual((await client.customerMatches(request)).matches, [{ ...match, consultant }]);
  scope = "invalid";
  await assert.rejects(client.customerMatches(request), { code: "invalid-customer-matches" });
  scope = "all";
  consultant = { phone: "private" };
  await assert.rejects(client.customerMatches(request), { code: "invalid-customer-matches" });
  consultant = null;
  match.score = 123;
  await assert.rejects(client.customerMatches(request), { code: "invalid-customer-matches" });
});

test("Kashano binary downloads require a recognized raster signature", () => {
  for (const [prefix, mime] of [["ffd8ffe0", "jpeg"], ["89504e470d0a1a0a", "png"],
    ["524946460000000057454250", "webp"], ["000000206674797061766966", "avif"]]) {
    assert.equal(rasterType(Buffer.from(prefix.padEnd(32, "0"), "hex")), "image/" + mime);
  }
  for (const contents of ["", "<svg></svg>", "<html>missing</html>", "not a JPEG file"]) {
    assert.equal(rasterType(Buffer.from(contents)), null);
  }
});

test("Kashano file endpoint retains only a flat image filename", () => {
  const base = "https://www.kashano.ir/api/files?path=";
  assert.equal(catalogPhotoUrl(base + "photo-1.jpeg&other=test", true).href, base + "photo-1.jpeg");
  for (const unsafe of ["../private.jpeg", "a%2fb.jpeg", "file.svg", "https://another.test/image.png"]) {
    assert.equal(catalogPhotoUrl(base + unsafe, true), null);
  }
  assert.equal(catalogPhotoUrl(base.replace("files", "other") + "photo.jpeg", true), null);
});
