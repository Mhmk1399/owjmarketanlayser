import { listingText } from "../utils/listingText.js";

// Persist only known field names and typed comparisons. No rule provides a
// database path, regular expression, full private address or contact value.
const groups = {
  "قیمت و معامله": [
    ["parentType", "نوع معامله", {
      residentialSale: "فروش مسکونی", residentialRent: "اجاره مسکونی", commercialSale: "فروش تجاری",
      commercialRent: "اجاره تجاری", shortTermRent: "اجاره کوتاه‌مدت", ConstructionProject: "پروژه ساخت",
    }],
    ["tradeType", "نوع ملک", {
      Apartment: "آپارتمان", House: "خانه", Villa: "ویلا", Old: "کلنگی", Office: "اداری", Shop: "مغازه",
      industrial: "صنعتی", partnerShip: "مشارکت", preSale: "پیش‌فروش",
    }],
    ["totalPrice", "قیمت کل", "number", "تومان"], ["pricePerMeter", "قیمت هر متر", "number", "تومان"],
    ["depositRent", "ودیعه", "number", "تومان"], ["rentPrice", "اجاره ماهانه", "number", "تومان"],
    ["convertible", "قابل تبدیل"], ["isFullMortgage", "رهن کامل"], ["isNegotiable", "قابل مذاکره"],
  ],
  "مشخصات ملک": [
    ["area", "متراژ", "number", "متر مربع"], ["rooms", "اتاق", "number"], ["floor", "طبقه", "number"],
    ["buildingDate", "سال ساخت", "number", "شمسی"], ["buildingAge", "سن بنا", "number", "سال"],
    ["totalFloors", "تعداد طبقات", "number"], ["unitsPerFloor", "واحد در طبقه", "number"],
    ["isTopFloor", "طبقه آخر"], ["isNewBuild", "نوساز"],
    ["propertyType", "نوع بنا", "text"], ["deedType", "نوع سند", "text"],
    ["buildingDirection", "جهت ساختمان", "text"], ["unitPosition", "موقعیت واحد", "text"],
    ["landWidth", "عرض زمین", "text"], ["buildingDensity", "تراکم ساختمان", "text"],
    ["buildingCondition", "وضعیت بنا", "text"], ["heatingSystem", "سیستم گرمایش", "text"],
    ["cooling", "سیستم سرمایش", "text"],
  ],
  "امکانات": [
    ["lift", "آسانسور"], ["parking", "پارکینگ"], ["storage", "انباری"], ["balcony", "بالکن"],
    ["rooftop", "روف‌گاردن"], ["lobby", "لابی"], ["doorman", "سرایداری"], ["security", "نگهبانی"],
    ["pool", "استخر"], ["sauna", "سونا"], ["gym", "سالن ورزش"], ["centralAntenna", "آنتن مرکزی"],
    ["airConditioning", "تهویه مطبوع"], ["heating", "گرمایش"],
  ],
  "موقعیت": [
    ["location", "محدوده", "text"], ["province", "استان", "text"], ["city", "شهر", "text"],
    ["district", "منطقه", "text"], ["neighborhood", "محله", "text"],
    ["latitude", "عرض جغرافیایی", "number"], ["longitude", "طول جغرافیایی", "number"],
    ["accuracy", "دقت نقشه", { approximate: "تقریبی", exact: "دقیق" }], ["radiusMeters", "شعاع موقعیت", "number", "متر"],
  ],
  "آگهی": [
    ["title", "عنوان", "text"], ["description", "توضیحات", "text"],
    ["imageCount", "تعداد عکس", "number"], ["hasVideo", "ویدیو"], ["hasContact", "شماره تماس"],
    ["hasAddress", "نشانی کامل"], ["advertiserType", "آگهی‌دهنده", { personal: "شخصی", "real-estate-business": "مشاور" }],
    ["type", "نوع فایل", { normal: "عادی", investment: "سرمایه‌گذاری" }],
    ["status", "وضعیت", { active: "فعال", pending: "در انتظار", sold: "فروخته‌شده", rented: "اجاره‌رفته",
      "not-seen": "نیازمند بررسی", "possibly-removed": "احتمال حذف", removed: "حذف‌شده" }],
  ],
  "امتیازهای پایه": [
    ["recommendation", "امتیاز بازار", "number"], ["dealValue", "ارزش معامله", "number"],
    ["confidence", "اطمینان", "number"], ["risk", "ریسک", "number"],
    ["dataQuality", "کیفیت داده", "number"], ["propertyQuality", "کیفیت ملک", "number"],
    ["modelValue", "ارزش مدل", "number"], ["nearbyValue", "ارزش مشابه‌ها", "number"],
    ["localPosition", "جایگاه محلی", "number"],
  ],
};
export const scenarioFields = Object.entries(groups).flatMap(([group, fields]) =>
  fields.map(([key, label, type = "boolean", unit]) => ({
    group, key, label, unit,
    ...(typeof type === "string" ? { type } : { type: "choice", choices: type }),
  })));
const byKey = new Map(scenarioFields.map(field => [field.key, field]));
const invalid = () => {
  throw Object.assign(new Error("Invalid scenario rule"), { status: 400, code: "invalid-scenario-config" });
};
export function normalizeRules(rules = []) {
  if (!Array.isArray(rules) || rules.length > byKey.size) invalid();
  const used = new Set();
  return rules.map(rule => {
    const field = byKey.get(rule?.field);
    if (!field || used.has(field.key)) invalid();
    used.add(field.key);
    const { points = 0, required = true, value, min, max } = rule;
    if (typeof required !== "boolean" || !Number.isFinite(points) || Math.abs(points) > 100 ||
        (!required && points === 0)) invalid();
    const item = { field: field.key, required, points };
    if (field.type === "number") {
      const bounds = [min, max].filter(n => n != null);
      if (!bounds.length || bounds.some(n => !Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER)
          || (bounds.length === 2 && min > max)) invalid();
      if (min != null) item.min = min;
      if (max != null) item.max = max;
    } else if (field.type === "boolean") {
      if (typeof value !== "boolean") invalid();
      item.value = value;
    } else {
      if (typeof value !== "string" || !value.trim() || value.length > 120 ||
          (field.type === "choice" && !Object.hasOwn(field.choices, value)) ||
          (field.type === "text" && !searchText(value))) invalid();
      item.value = value.trim();
    }
    return item;
  });
}

const category = new Map([
  ["buy-residential-apartment", ["residentialSale", "Apartment"]], ["buy-apartment", ["residentialSale", "Apartment"]],
  ["rent-residential-apartment", ["residentialRent", "Apartment"]],
  ["buy-residential-villa", ["residentialSale", "Villa"]], ["rent-residential-villa", ["residentialRent", "Villa"]],
  ["buy-residential-land", ["residentialSale"]], ["buy-residential", ["residentialSale"]],
  ["rent-residential", ["residentialRent"]], ["buy-commercial", ["commercialSale"]],
  ["rent-commercial", ["commercialRent"]], ["short-term-rent", ["shortTermRent"]],
]);
const trades = new Map([
  ["آپارتمان", "Apartment"], ["خانه", "House"], ["ویلا", "Villa"], ["کلنگی", "Old"], ["اداری", "Office"],
  ["دفتر کار", "Office"], ["مغازه", "Shop"], ["صنعتی", "industrial"],
]);

// New snapshots include imputed values. A required filter can match only
// an observed fact. The model still uses its imputed features for valuation.
export function scenarioFacts(row, snapshot, phoneEligible = false) {
  const property = row.property ?? {};
  const details = row.propertyDetails ?? {};
  const prices = row.pricing ?? {};
  const amenities = row.amenities ?? {};
  const coords = row.coordinates ?? {};
  const [parent, trade] = category.get(row.subcategory) || [];
  const facts = {
    title: listingText(row.title), description: listingText(row.description),
    parentType: row.parentType ?? parent,
    tradeType: row.tradeType ?? trades.get(details.propertyType) ?? trade,
    type: row.type, status: row.lifecycle?.status ?? row.status, advertiserType: row.advertiserType,
    totalPrice: prices.price ?? row.totalPrice ?? row.asking?.askingPrice,
    pricePerMeter: prices.pricePerMeter ?? row.pricePerMeter ?? row.asking?.askingPricePerMeter,
    depositRent: prices.deposit ?? row.depositRent, rentPrice: prices.rent ?? row.rentPrice,
    convertible: prices.convertible ?? row.convertible, isFullMortgage: prices.isFullMortgage ?? row.isFullMortgage,
    isNegotiable: prices.isNegotiable ?? row.isNegotiable,
    area: property.area ?? row.area, buildingDate: property.constructionYear ?? row.buildingDate,
    rooms: property.rooms ?? row.rooms, floor: property.floor ?? row.floor,
    unitsPerFloor: property.unitsPerFloor ?? row.unitsPerFloor, totalFloors: property.totalFloors ?? row.totalFloors,
    location: [row.neighborhood, row.district, row.city, row.location].filter(x => typeof x === "string").join(" "),
    latitude: coords.latitude ?? coords.lat, longitude: coords.longitude ?? coords.lng,
    accuracy: coords.accuracy, radiusMeters: coords.radiusMeters,
    imageCount: row.imageCount ?? row.images?.length, hasVideo: row.hasVideo ?? (row.video ? true : undefined),
    hasContact: phoneEligible ? true : row.hasContact, hasAddress: row.hasAddress,
  };
  if (Number.isFinite(facts.buildingDate)) {
    facts.buildingAge = snapshot.property?.buildingAge;
    facts.isNewBuild = snapshot.property?.isNewBuild;
  }
  if (Number.isFinite(facts.floor) && Number.isFinite(facts.totalFloors)) {
    facts.isTopFloor = facts.floor >= facts.totalFloors;
  }
  for (const key of ["province", "city", "district", "neighborhood"]) facts[key] = row[key] ?? row.locationDetails?.[key];
  for (const [key] of groups["امکانات"]) {
    const value = amenities[key === "lift" ? "elevator" : key] ?? row.extraAmenities?.[key] ?? row[key];
    if (typeof value === "boolean" || value === 0 || value === 1) facts[key] = Boolean(value);
  }
  for (const [key,, type] of groups["مشخصات ملک"]) {
    if (type === "text") facts[key] = details[key === "heatingSystem" ? "heating" : key];
  }
  for (const [key] of groups["امتیازهای پایه"]) facts[key] = snapshot.scores?.[key];
  return Object.fromEntries(Object.entries(facts).filter(([, value]) => value != null && value !== ""));
}

const searchText = value => String(value).normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک")
  .replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/[\s\u200c]/gu, "").toLowerCase();
export function ruleMatches(rule, facts) {
  const value = facts[rule.field];
  if (value == null) return false;
  const type = byKey.get(rule.field)?.type;
  if (type === "number") return Number.isFinite(value)
    && (rule.min == null || value >= rule.min) && (rule.max == null || value <= rule.max);
  if (type === "text") return searchText(value).includes(searchText(rule.value));
  return value === rule.value;
}
