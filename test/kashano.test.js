import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { detailCoverage } from "../kashano/coverage.js";
import { cleanListings } from "../src/scoring/cleanListings.js";
import { settings } from "../kashano/config.js";
import { createClient, diagnostics, FeedError } from "../kashano/client.js";
import { defaultAreas, feedReferer, inFeed, mapAreas } from "../kashano/feed.js";
import snapshot from "../kashano/areas.json" with { type: "json" };
import { service, leadId, resolveAreas } from "../kashano/services/kashanoService.js";
import { facts, mapDetail } from "../kashano/mapper.js";
import { Listing } from "../src/models/listing.js";
import { ListingObservation } from "../src/models/listingObservation.js";
import { assertIdentity, divarSource } from "../src/collector/listingSource.js";

const config = { currency: "RIAL", requestsPerMinute: 20, timeoutMs: 3000 };
const now = new Date("2026-10-25T00:00:00Z");
const fixture = { lead: { _id: "abc", dType: "SALE", price: { total: "۱۰۰٬۰۰۰٬۰۰۰٬۰۰۰" },
  contact: { name: "private-name", tel1: "09120000000" }, dscr: ["private-body"] },
  address: { city: "تهران", area: { name: "ونک" }, generic: "private-street", latitude: 35.8, longitude: 51.3 },
  eType: "APARTMENT", age: 0, sizeSubs: "١٠٠", floor: [0], facilities: ["PARKING"], rooms: 2,
};
const job = { _id: "abc", facts: facts(fixture, "RIAL", now) };

test("Kashano yields the strict listing and history shape with no private fields", async () => {
  const listing = mapDetail(job, fixture, null, config, now);
  assert.equal(listing.token, "kashano_abc");
  assert.deepEqual(listing.source, { provider: "kashano", externalId: "abc" });
  assert.equal(listing.property.floor, 0);
  assert.equal(listing.property.constructionYear, 1405);
  assert.equal(listing.pricing.price, 10000000000);
  assert.equal(listing.pricing.pricePerMeter, 100000000);
  assert.equal(listing.amenities.elevator, null);
  assert.equal(listing.amenities.parking, true);
  assert.equal(listing.neighborhood, "ونک");
  assert.equal(listing.advertiserType, "unknown");
  assert.equal(listing.url, null);
  assert.equal(listing.quality.outcome, "history-only");
  assert.doesNotMatch(JSON.stringify([job, listing]), /private-|0912|35\.8|51\.3|rawDetail/);
  await new Listing(listing).validate();
  await new ListingObservation({ snapshot: listing, token: listing.token, runId: "run", observedAt: now,
    eventType: "created", contentFingerprint: listing.contentFingerprint }).validate();
});

test("approved area maps use an approximate point and invalidate transit when the location changes", async () => {
  const raw = { ...fixture, address: { ...fixture.address, areaID: 413, latitude: 35.718612, longitude: 51.493161 } };
  const listing = mapDetail(job, raw, null, config, now);
  assert.equal(listing.coordinates.latitude, 35.719);
  assert.equal(listing.coordinates.longitude, 51.493);
  assert.equal(listing.coordinates.accuracy, "approximate");
  assert.doesNotMatch(JSON.stringify(listing), /private-|0912|35\.718612|51\.493161/);
  await new Listing(listing).validate();
  listing.nearbyPlaces = [{ title: "ونک" }];
  assert.deepEqual(mapDetail(job, raw, listing, config, now).nearbyPlaces, listing.nearbyPlaces);
  raw.address.latitude = "۳۵٫۷۱۹۸";
  const moved = mapDetail(job, raw, listing, config, now);
  assert.equal(moved.coordinates.latitude, 35.72);
  assert.deepEqual(moved.nearbyPlaces, []);
  for (const invalid of [null, 0, " ", 95, false]) {
    raw.address.latitude = invalid;
    const invalidated = mapDetail(job, raw, listing, config, now);
    assert.equal(invalidated.coordinates.latitude, null);
    assert.equal(invalidated.coordinates.longitude, null);
  }
});

test("no defaults for missing types, no identity changes, preserves zero and sparse refresh", () => {
  assert.deepEqual(facts({}, "TOMAN"), {});
  assert.equal(leadId({ lead: { _id: "a" }, _id: "b" }), "a");
  assert.throws(() => leadId({ _id: "../x" }), /invalid-id/);
  assert.throws(() => mapDetail(job, { _id: "wrong" }, null, config, now), /mismatch/);
  assert.throws(() => mapDetail({ _id: "abc" }, { _id: "abc", rooms: 1 }, null, config, now), /category/);
  assert.throws(() => divarSource("kashano_abc"), /reserved/);
  const a = mapDetail(job, fixture, null, config, now);
  assert.throws(() => assertIdentity(a, { token: a.token, source: divarSource("abc") }), /conflict/);
  const b = mapDetail({ _id: "abc", facts: { type: "apartment", deal: "SALE" } }, { _id: "abc", rooms: 2 }, a, config, now);
  assert.equal(a.contentFingerprint, b.contentFingerprint);
  const rent = mapDetail(job, { _id: "abc", dealType: "RENT", monthlyRent: 0, depositPrice: 100 }, a, config, now);
  assert.equal(rent.pricing.rent, 0);
  assert.equal(rent.pricing.price, null);
  assert.equal(rent.pricing.isFullMortgage, true);
  assert.throws(() => facts({ totalPrice: "12foo" }, "RIAL"), /invalid-money/);
  assert.throws(() => mapDetail(job, { _id: "abc", unitPrice: 1 }, a, config, now), /price-mismatch/);
});

test("Kashano MORTGAGE_RENT preserves toman deposits and distinguishes zero from positive rent", () => {
  for (const rent of [0, 6000000]) {
    const raw = { eType: "APARTMENT", lead: {
      _id: "r1", dType: "MORTGAGE_RENT", price: { rahn: 600000000, rent },
    } };
    const result = mapDetail({ _id: "r1" }, raw, null, { currency: "TOMAN" }, now);
    assert.equal(result.subcategory, "rent-residential-apartment");
    assert.equal(result.pricing.currency, "TOMAN");
    assert.equal(result.pricing.deposit, 600000000);
    assert.equal(result.pricing.rent, rent);
    assert.equal(result.pricing.isFullMortgage, rent === 0 ? true : null);
  }
});

test("subscription, list and detail reject malformed or ambiguous provider responses", async () => {
  const api = service(async () => ({}));
  await assert.rejects(api.checkFilingStatus(), /subscription/);
  await assert.rejects(api.fetchLeadsList(0, 50), /invalid-list/);
  await assert.rejects(api.fetchLeadDetail("abc"), /invalid-id/);
  assert.deepEqual(await service(async (_, p) => {
    assert.equal(p.sources, "kashano,mine");
    return { items: [] };
  }).fetchLeadsList(10, 2), []);
});

test("access failures stop immediately, cooldown honors Retry-After, network failures are bounded", async () => {
  for (const [status, count, reason] of [[401,1,"access-denied"],[403,1,"access-denied"],[429,1,"cooldown"],[500,3,"upstream-unavailable"]]) {
    let calls = 0;
    const get = createClient(config, { wait: async () => {}, fetchImpl: async (url, opts) => {
      calls++;
      assert.equal(url.origin, "https://www.kashano.ir");
      assert.equal(opts.redirect, "error");
      return new Response("private-body", { status, headers: { "retry-after": "120" } });
    } });
    await assert.rejects(get("/leads"), error => error.message === reason && (status !== 429 || error.waitMs === 120000));
    assert.equal(calls, count);
  }
  const get = createClient(config, { fetchImpl: async () => new Response("x".repeat(2097153)) });
  await assert.rejects(get("/leads"), /response-too-large/);
});

test("authenticated client sends the session profile and diagnoses denied requests without leaking identifiers", async () => {
  const requests = [];
  const get = createClient({ ...config, token: "secret-token", device: "private-device" }, {
    wait: async () => {},
    fetchImpl: async (url, opts) => {
      requests.push(opts.headers);
      return new Response("private-body", { status: requests.length === 1 ? 401 : 403 });
    },
  });
  for (const [path, operation, status] of [["/leads", "list", 401], ["/leads/private-id", "detail", 403]]) {
    await assert.rejects(get(path), error => {
      const info = diagnostics(error);
      assert.equal(info.operation, operation);
      assert.equal(info.httpStatus, status);
      assert.ok(info.hint);
      assert.doesNotMatch(JSON.stringify(info), /secret-token|private-/);
      return true;
    });
  }
  assert.equal(requests.length, 2);
  for (const headers of requests) {
    assert.equal(headers.authorization, "Bearer secret-token");
    assert.equal(headers.devid, "private-device");
    assert.ok(headers["user-agent"]);
  }
  assert.equal(requests[0].referer, feedReferer);
  assert.equal(requests[1].referer, "https://www.kashano.ir/leads/?kashano=1");
  assert.equal(requests[1]["cache-control"], "no-cache");
});

test("writer defaults to toman and requires explicit activation and analytics database", () => {
  const env = { KASHANO_AUTH_TOKEN: "test", KASHANO_DEV_ID: "test" };
  assert.equal(settings(env, "preview").currency, "TOMAN");
  assert.equal(settings({ ...env, KASHANO_PRICE_UNIT: " rial " }, "preview").currency, "RIAL");
  assert.throws(() => settings({ ...env, KASHANO_PRICE_UNIT: "USD" }, "preview"), /PRICE_UNIT/);
  assert.throws(() => settings(env, "start"), /ENABLED/);
  env.KASHANO_ENABLED = "true";
  assert.throws(() => settings(env, "start"), /MONGODB_URI/);
  assert.throws(() => settings({ ...env, MONGODB_URI: "test", MONGODB_DB_NAME: "owj_web" }, "once"), /protected/);
  const ready = { ...env, MONGODB_URI: "test", MONGODB_DB_NAME: "kashano_trial" };
  for (const mode of ["once", "start"]) {
    assert.throws(() => settings(ready, mode), /PRIVATE_KEY/);
    const config = settings({ ...ready, KASHANO_PRIVATE_KEY: "ab".repeat(32) }, mode);
    assert.equal(config.currency, "TOMAN");
    assert.equal(config.privateStore.database, ready.MONGODB_DB_NAME);
  }
});

test("Kashano detail request matches the sample URL and preserves provider fields", async () => {
  const raw = { ...fixture, parking: "NONE", address: { city: "تهران", areaID: 413,
    area: { name: "شهید ثانی (46 متری نارمک)" }, generic: "نارمک جنوبی ", aPrivate: "private-address" } };
  let request;
  const get = createClient(config, { fetchImpl: async (url, opts) => {
    request = { url, headers: opts.headers };
    return Response.json(raw);
  } });
  assert.deepEqual(await service(get).fetchLeadDetail("abc"), raw);
  assert.equal(request.url.pathname, "/api/leads/abc");
  assert.deepEqual([...request.url.searchParams.keys()], ["rndd"]);
  assert.equal(request.headers.pragma, "no-cache");
  const listing = mapDetail(job, raw, null, config, now);
  assert.equal(listing.neighborhood, "شهید ثانی (46 متری نارمک)");
  assert.equal(listing.amenities.parking, false);
  assert.doesNotMatch(JSON.stringify(listing), /private-|0912/);
  assert.equal(facts({ address: { ...raw.address, areaID: null, generic: "private-address" } }, "TOMAN").neighborhood, undefined);
});

test("private records use the same database by default and can use a separate scoped database", () => {
  const env = { MONGODB_URI: "test", MONGODB_DB_NAME: "kashano_trial" };
  assert.equal(settings(env, "status").privateStore, null);
  assert.throws(() => settings(env, "detail"), /PRIVATE_KEY/);
  assert.equal(settings({ ...env, KASHANO_PRIVATE_KEY: "ab".repeat(32) }, "detail").privateStore.database, env.MONGODB_DB_NAME);
  env.KASHANO_PRIVATE_DB = "kashano_trial_private";
  assert.throws(() => settings(env, "status"), /PRIVATE_KEY/);
  env.KASHANO_PRIVATE_KEY = "ab".repeat(32);
  assert.equal(settings(env, "detail").privateStore.key.length, 32);
  assert.equal(settings(env, "detail").privateStore.database, env.KASHANO_PRIVATE_DB);
  assert.throws(() => settings({ ...env, KASHANO_PRIVATE_DB: "owj_web" }, "status"), /PRIVATE_DB/);
});

test("filtered preview reports field availability even for malformed prices, without printing contacts", () => {
  const stub = "data:text/javascript," + encodeURIComponent(`
    const row = ${JSON.stringify(fixture)};
    row.address.areaID = 167;
    row.lead.dType = "SALE_OR_EXCHANGE";
    const other = { ...row, lead: { ...row.lead, _id: "def", price: {total:"bad"} } };
    globalThis.fetch = async url => {
      if (url.pathname.endsWith("/last")) return Response.json({state:"SERVICE_STATE_ACTIVE"});
      if (url.pathname.endsWith("/areas")) return Response.json([]);
      if (url.pathname.endsWith("/leads")) return Response.json([row, other]);
      return Response.json(url.pathname.endsWith("/abc") ? row : other);
    };
  `);
  const output = execFileSync(process.execPath, ["--import", stub, "kashano/index.js", "preview"], {
    cwd: new URL("../", import.meta.url), encoding: "utf8", timeout: 15000,
    env: { NODE_ENV: "production", KASHANO_AUTH_TOKEN: "synthetic", KASHANO_DEV_ID: "synthetic",
      KASHANO_REQUESTS_PER_MINUTE: "60", KASHANO_PRICE_UNIT: "RIAL" },
  });
  assert.doesNotMatch(output, /private-|09120000000|synthetic/);
  const { samples, matched, areaNames } = JSON.parse(output.trim().split("\n").at(-1));
  assert.equal(areaNames, 158);
  assert.equal(matched, 2);
  assert.equal(samples[0].neighborhood, "هروی");
  assert.equal(samples[0].hasContactName, true);
  assert.equal(samples[0].hasContactNumber, true);
  assert.equal(samples[1].mappingError, "invalid-money");
});

test("KOLANGI sale uses the land category and plot size while retaining the old-house label", () => {
  const raw = { _id: "plot", eType: "KOLANGI", size: 160, sizeSubs: 210, dealType: "SALE_OR_EXCHANGE",
    totalPrice: 138000000000, unitPrice: 862500000 };
  const listing = mapDetail({ _id: "plot" }, raw, null, { currency: "TOMAN" }, now);
  assert.equal(listing.property.area, 160);
  assert.equal(listing.pricing.pricePerMeter, 862500000);
  assert.equal(listing.subcategory, "buy-residential-land");
  assert.match(listing.title, /کلنگی/);
});

test("Kashano list and map requests preserve both query orders and filters across pages", async () => {
  const parentIds = "596,578,585,583,423,413,408,404,394,381,375,363,227,222,220,218,213,210,202,201,200,194,175,167,419,429,589,610,617";
  const sorted = "167,175,194,200,201,202,210,213,218,220,222,227,363,375,381,394,404,408,413,419,423,429,578,583,585,589,596,610,617";
  const requests = [];
  const api = service(createClient(config, { wait: async () => {}, fetchImpl: async (url, opts) => {
    requests.push({ url, headers: opts.headers });
    return Response.json(url.pathname === "/api/map/areas" ? snapshot : []);
  } }));
  const names = await api.fetchAreas();
  assert.equal(names.size, 158);
  assert.equal(mapAreas, sorted);
  assert.equal(requests[0].url.search, "?areas=" + sorted);
  assert.equal(requests[0].url.pathname, "/api/map/areas");
  for (const first of [0, 40]) {
    await api.fetchLeadsList(first, 50);
    const { url } = requests.at(-1);
    const rnd = url.searchParams.get("rnd");
    assert.match(rnd, /^\d+$/);
    assert.equal(url.pathname, "/api/leads");
    assert.equal(url.search, "?areas=" + parentIds + "&sources=kashano,mine&archiveLabel=LABEL_ACTIVE&eTypes=APARTMENT&dTypes=SALE_OR_EXCHANGE,ADVANCE_SALE&first=" + first + "&count=50&rnd=" + rnd + "&rndd=" + rnd);
  }
  for (const { headers } of requests) {
    assert.equal(headers.referer, "https://www.kashano.ir/leads/?eType=APARTMENT&dType=SALE&areas=" + parentIds + "&kashano=1");
    assert.equal(headers["cache-control"], "no-cache");
  }
  assert.equal(await resolveAreas(service(async () => [])), defaultAreas);
  await assert.rejects(resolveAreas(service(async () => { throw new FeedError("access-denied", 1800000); })), /access-denied/);
});

test("area IDs include selected children and advance sales stay distinct in mapped titles", () => {
  const raw = { _id: "advance", eType: "APARTMENT", address: { area: { areaID: "168" } },
    lead: { dType: "ADVANCE_SALE", state: "LEAD_STATE_ACTIVE", isMine: true }, sizeSubs: 60 };
  assert.ok(inFeed(raw, defaultAreas));
  const summary = facts(raw, "TOMAN");
  assert.equal(summary.neighborhood, "مکران");
  assert.equal(summary.city, "تهران");
  assert.ok(inFeed({ _id: "advance" }, defaultAreas, summary));
  const result = mapDetail({ _id: "advance", facts: summary }, { _id: "advance", rooms: 2 }, null, config, now);
  assert.equal(result.subcategory, "buy-residential-apartment");
  assert.equal(result.source.provider, "kashano");
  assert.equal(result.neighborhood, "مکران");
  assert.match(result.title, /پیش فروش/);
  for (const patch of [{ eType: "VILA" }, { address: { areaID: 99999 } },
    { lead: { dType: "MORTGAGE_RENT" } }, { lead: { dType: "ADVANCE_SALE", state: "LEAD_STATE_ARCHIVED" } }]) {
    assert.equal(inFeed({ ...raw, ...patch }, defaultAreas), false);
  }
});


test("approved Kashano listings can enter the price model without a Divar URL or a contact", () => {
  const listing = mapDetail(job, { ...fixture, address: { ...fixture.address, areaID: 413 } }, null, config, now);
  assert.equal(listing.quality.outcome, "scoring-ready");
  const cleaned = cleanListings([listing]);
  assert.equal(cleaned.records[0].token, "kashano_abc");
  assert.doesNotMatch(JSON.stringify(cleaned.records), /divar|private-|09120000000/);
  assert.equal(detailCoverage({ lead: { contact: { tel2: "۰۹۱۲ ۰۰۰ ۰۰۰۰" } } }).contactNumber, true);
  assert.equal(detailCoverage({ lead: { contact: { tel1: "—", tel2: "00000000" } } }).contactNumber, false);
});
