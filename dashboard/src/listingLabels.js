export const lifecycleLabels = {
  active: "فعال",
  "not-seen": "نیاز به بررسی (یک بار دیده نشده)",
  "possibly-removed": "نیاز به بررسی (غیبت تکراری)",
  removed: "حذف‌شده",
};

export const amenityLabels = {
  elevator: "آسانسور",
  parking: "پارکینگ",
  storage: "انباری",
  balcony: "بالکن",
  rooftop: "روف‌گاردن",
  lobby: "لابی",
  doorman: "سرایدار",
  security: "امنیت",
  pool: "استخر",
  sauna: "سونا",
  gym: "باشگاه",
  centralAntenna: "آنتن مرکزی",
  airConditioning: "تهویه",
  heating: "گرمایش",
};

const categoryLabels = new Map([
  ["buy-residential-apartment", "خرید آپارتمان"],
  ["buy-apartment", "خرید آپارتمان"],
  ["rent-residential-apartment", "اجاره آپارتمان"],
  ["buy-residential-villa", "خرید خانه و ویلا"],
  ["rent-residential-villa", "اجاره خانه و ویلا"],
  ["buy-residential-land", "خرید زمین و کلنگی"],
  ["buy-commercial", "خرید ملک تجاری"],
  ["rent-commercial", "اجاره ملک تجاری"],
  ["buy-residential", "خرید ملک مسکونی"],
  ["rent-residential", "اجاره ملک مسکونی"],
  ["short-term-rent", "اجاره کوتاه‌مدت"],
]);

export function categoryLabel(value) {
  return categoryLabels.get(value) ?? value;
}

export function listingPriceRows({ pricing, subcategory }) {
  const rental = Number.isFinite(pricing?.deposit) || Number.isFinite(pricing?.rent) || /rent/.test(subcategory || "");
  return rental
    ? [["ودیعه", pricing?.deposit], ["اجاره", pricing?.rent]]
    : [["قیمت کل", pricing?.price], ["هر متر", pricing?.pricePerMeter]];
}

// Imported titles and descriptions may include a source link or page suffix.
// Keep the original data and words describing an actual wall intact.
export function listingText(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\b(?:https?:\/\/)?(?:[\w-]+\.)?(?:divar|kashano)\.ir\b(?:[/?#][^\s،؛<>)]*)?/gi, "")
    .replace(/[|｜–—-]\s*(?:د[یي]وار|divar|کاشانو|kashano)\s*$/i, "")
    .trim();
}

export function listingTitle(value) {
  return listingText(value) || "آگهی بدون عنوان";
}
