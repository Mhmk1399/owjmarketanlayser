const translations = {
  "Asking price is materially below the blended benchmark.": "قیمت پیشنهادی به‌طور محسوسی پایین‌تر از مبنای مقایسه است.",
  "Asking price is materially above the blended benchmark.": "قیمت پیشنهادی به‌طور محسوسی بالاتر از مبنای مقایسه است.",
  "Asking price is close to the blended benchmark.": "قیمت پیشنهادی به مبنای مقایسه نزدیک است.",
  "Attribute-adjusted nearby comparable evidence is strong.": "شواهد فایل‌های مشابه نزدیک، پس از تعدیل مشخصات، قوی است.",
  "Attribute-adjusted nearby comparable evidence is moderate.": "شواهد فایل‌های مشابه نزدیک، پس از تعدیل مشخصات، متوسط است.",
  "Nearby comparable evidence is limited.": "تعداد یا کیفیت فایل‌های مشابه نزدیک محدود است.",
  "Location confidence is reduced because Divar supplied an approximate coordinate.": "به‌دلیل تقریبی بودن موقعیت منبع، اطمینان مکان کاهش یافته است.",
  "The price or evidence pattern is unusual, so the risk gate reduced the recommendation.": "قیمت یا شواهد غیرمعمول‌اند و اثر ریسک امتیاز را کاهش داده است.",
};

export function scoreExplanation(value) {
  if (typeof value !== "string") return "";
  const missing = value.match(/^(\d+) optional fields were imputed and recorded\.$/);
  if (missing) return `${new Intl.NumberFormat("fa-IR").format(Number(missing[1]))} فیلد اختیاری با مقدار جایگزین محاسبه و ثبت شده‌اند.`;
  return translations[value] || value;
}
