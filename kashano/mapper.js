import { toPublicMarketListing } from "../src/collector/publicListing.js";
import { locationHierarchy } from "../src/locations/hierarchy.js";
import { FeedError } from "./client.js";
import { leadId } from "./services/kashanoService.js";
import { defaultAreas } from "./feed.js";
import { kashanoMapPoint } from "../src/kashano/mapPoint.js";

function number(input, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const value = Array.isArray(input) ? input[0] : input;
  if (value == null || value === "") return null;
  const text = String(value).trim()
    .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[,،٬\s]/g, "").replace("٫", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return null;
  const result = Number(text);
  return result >= min && result <= max ? result : null;
}

function integer(input, min, max) {
  const n = number(input, min, max);
  return Number.isInteger(n) ? n : null;
}

const place = (value, type, parentId) => {
  const name = value?.name ?? value;
  if (typeof name !== "string" || name.length > 120) return null;
  return locationHierarchy.findByName(name, { type, parentId, fuzzy: false })?.node;
};

const types = new Map([
  ["APARTMENT", "apartment"], ["VILLA", "villa"], ["VILA", "villa"],
  ["LAND", "land"], ["KOLANGI", "old-house"],
]);
const deals = new Map([
  ["SALE", "buy"], ["SALE_OR_EXCHANGE", "buy"], ["ADVANCE_SALE", "buy"],
  ["RENT", "rent"], ["MORTGAGE", "rent"], ["MORTGAGE_RENT", "rent"],
]);
const names = { apartment: "آپارتمان", villa: "ویلا", land: "زمین", "old-house": "ملک کلنگی" };
const compact = record => Object.fromEntries(Object.entries(record).filter(([, v]) => v != null));

// Only these facts may enter Analytics. The original source documents are
// handled separately by the worker's encrypted private store.
export function facts(raw, unit, now = new Date(), areas = defaultAreas) {
  if (!["RIAL", "TOMAN"].includes(unit)) throw new FeedError("unknown-price-unit");
  const lead = raw.lead || {};
  const address = raw.address || {};
  const price = lead.price || raw.price || {};
  const money = value => {
    if (value == null || value === "") return null;
    const n = integer(value, 0, Number.MAX_SAFE_INTEGER);
    if (n == null) throw new FeedError("invalid-money");
    return unit === "RIAL" ? n / 10 : n;
  };
  const age = integer(raw.age, 0, 1600);
  const year = parseInt(new Intl.DateTimeFormat("en-US-u-ca-persian", {
    timeZone: "Asia/Tehran", year: "numeric",
  }).format(now), 10);
  const areaId = integer(address.areaID ?? address.area?.areaID ?? raw.areaID, 1, Number.MAX_SAFE_INTEGER);
  const providerName = areas.get(areaId);
  const city = place(address.city ?? (providerName ? "تهران" : null), "2", null);
  const area = city && (place(address.area, "4", city.id) ??
    place(raw.district, "4", city.id) ?? place(address.generic, "4", city.id));
  const has = flag => Array.isArray(raw.facilities) && raw.facilities.includes(flag) ? true : null;
  const parking = integer(raw.parking, 0, 100);
  const deal = lead.dType ?? raw.dealType;
  const type = raw.eType == null ? null : types.get(raw.eType) ?? "unknown";
  // Kashano prices old houses by plot size. sizeSubs is the built area.
  const plot = type === "old-house" || type === "land";
  return compact({
    type,
    deal: deal == null ? null : deals.has(deal) ? deal : "unknown",
    city: city?.name, neighborhood: providerName ?? area?.name,
    kashanoAreaId: providerName ? areaId : null,
    area: number(plot ? raw.size : raw.sizeSubs, 1, 1000000) ??
      number(raw.area, 1, 1000000) ?? number(plot ? raw.sizeSubs : raw.size, 1, 1000000),
    rooms: integer(raw.rooms, 0, 100), floor: integer(raw.floor, -20, 200),
    totalFloors: integer(raw.floors, 1, 200), unitsPerFloor: integer(raw.floorUnits, 1, 500),
    constructionYear: age == null ? null : age <= 100 ? year - age : age >= 1250 && age <= year ? age : null,
    price: money(price.total ?? raw.totalPrice), pricePerMeter: money(price.meter ?? raw.unitPrice),
    deposit: money(price.deposit ?? price.rahn ?? raw.depositPrice),
    rent: money(price.rent ?? price.ejareh ?? raw.monthlyRent),
    elevator: has("ASANSOR"), storage: has("ANBARI"), balcony: has("BALKON"),
    parking: raw.parking === "NONE" ? false : parking == null ? has("PARKING") : parking > 0,
  });
}

export function mapDetail(job, detail, existing, config, now, areas = defaultAreas) {
  if (leadId(detail) !== job._id) throw new FeedError("id-mismatch");
  const data = facts(detail, config.currency, now, areas);
  if (!Object.keys(data).length) throw new FeedError("empty-detail");
  const f = { ...job.facts, ...data };
  const deal = deals.get(f.deal);
  const category = f.type === "old-house" ? "land" : f.type;
  if (!deal || !Object.hasOwn(names, f.type) || (deal === "rent" && category === "land")) {
    throw new FeedError("unsupported-category");
  }
  const subcategory = deal + "-residential-" + category;
  // Do not carry financials across a change in transaction type.
  const prior = existing?.subcategory === subcategory ? existing : null;
  const property = { ...prior?.property, ...f, propertyType: names[f.type] };
  const sale = deal === "buy";
  const price = f.price ?? prior?.pricing.price;
  const unitPrice = f.pricePerMeter ?? (price == null ? prior?.pricing.pricePerMeter : null);
  if (sale && price && f.area && unitPrice && Math.abs(unitPrice * f.area / price - 1) > 0.15) {
    throw new FeedError("price-mismatch");
  }
  const rent = f.rent ?? prior?.pricing.rent;
  const deposit = f.deposit ?? prior?.pricing.deposit;
  const city = f.city ?? prior?.city;
  const neighborhood = areas.get(f.kashanoAreaId) ?? f.neighborhood ?? (city === prior?.city ? prior?.neighborhood : null);
  const title = [names[f.type], property.area && property.area + " متری", neighborhood ?? city,
    f.deal === "SALE_OR_EXCHANGE" && "فروش یا معاوضه", f.deal === "ADVANCE_SALE" && "پیش فروش",
    f.deal === "MORTGAGE" && "رهن"].filter(Boolean).join(" ");
  const missingFields = Object.entries({ area: property.area, city, neighborhood,
    ...(sale ? { price } : { deposit, rent }) }).filter(([, v]) => v == null).map(([k]) => k);
  return toPublicMarketListing({
    token: "kashano_" + job._id, url: null, title, category: "real-estate", subcategory,
    city, neighborhood, property,
    coordinates: areas.has(f.kashanoAreaId) ? kashanoMapPoint(detail.address) : null,
    pricing: sale ? { price, pricePerMeter: unitPrice } : {
      deposit, rent, isFullMortgage: f.deal === "MORTGAGE" || (deposit > 0 && rent === 0) ? true : null,
    },
    amenities: { ...prior?.amenities, ...f }, advertiser: {}, images: [],
    extractionSource: "kashano-detail", quality: { missingFields },
  }, existing, now.toISOString(), null, { provider: "kashano", externalId: job._id });
}
