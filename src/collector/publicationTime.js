const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const WORD_NUMBERS = Object.freeze({
  یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10,
});

function latinDigits(value) {
  return String(value || "")
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

function normalizedText(value) {
  return latinDigits(value)
    .normalize("NFKC")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200d]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const numeric = typeof value === "number" ? value : Number.NaN;
  const date = Number.isFinite(numeric)
    ? new Date(numeric < 10_000_000_000 ? numeric * 1000 : numeric)
    : new Date(String(value));
  return Number.isFinite(date.valueOf()) ? date : null;
}

function amountFrom(value) {
  if (/^\d+$/.test(value)) return Number(value);
  return WORD_NUMBERS[value] ?? 1;
}

export function parsePublicationTime(value, { now = Date.now() } = {}) {
  const direct = validDate(value);
  if (direct && (typeof value === "number" || /^\d{4}-\d{2}-\d{2}/.test(String(value)))) {
    return direct.toISOString();
  }
  const text = normalizedText(value);
  if (!text) return null;
  if (/لحظاتی|همین الان|چند لحظه/.test(text)) return new Date(now).toISOString();
  if (/^امروز(?:\s|$)/.test(text)) return new Date(now).toISOString();
  if (/^پریروز(?:\s|$)/.test(text)) return new Date(now - 2 * 86_400_000).toISOString();
  if (/^دیروز(?:\s|$)/.test(text)) return new Date(now - 86_400_000).toISOString();

  const relative = text.match(/(?:^|\s)(\d+|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)?\s*(دقیقه|ساعت|روز|هفته|ماه|سال)(?:\s*(?:پیش|قبل))?(?=\s|$)/u);
  if (!relative) return null;
  const amount = amountFrom(relative[1] || "یک");
  const unitMs = {
    دقیقه: 60_000,
    ساعت: 3_600_000,
    روز: 86_400_000,
    هفته: 7 * 86_400_000,
    ماه: 30 * 86_400_000,
    سال: 365 * 86_400_000,
  }[relative[2]];
  return new Date(now - amount * unitMs).toISOString();
}

export function resolvePublication({ text = null, at = null, source = null } = {}, existing = null, now = new Date().toISOString()) {
  const explicitAt = validDate(at)?.toISOString() ?? null;
  const existingAt = validDate(existing?.at)?.toISOString() ?? null;
  const relativeAt = parsePublicationTime(text, { now: Date.parse(now) });
  if (explicitAt) return { text: text || null, at: explicitAt, source: source || "platform-timestamp" };
  if (existingAt && existing?.source !== "first-seen-fallback") {
    return { text: text || existing?.text || null, at: existingAt, source: existing.source || source || "platform-relative" };
  }
  if (relativeAt) return { text: text || null, at: relativeAt, source: source || "platform-relative" };
  if (existingAt) return { text: text || existing?.text || null, at: existingAt, source: existing.source || "first-seen-fallback" };
  return { text: text || null, at: now, source: "first-seen-fallback" };
}

export const _publicationTimeHelpers = { latinDigits, normalizedText, validDate };
