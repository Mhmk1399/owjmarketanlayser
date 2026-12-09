import "./ListingEvidence.css";

const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" });
const availabilityLabels = {
  active: "فعال در آخرین بررسی",
  "needs-review": "نیازمند بررسی دوباره",
  "possibly-removed": "احتمال حذف؛ در چند بررسی دیده نشد",
  excluded: "خارج‌شده از فهرست شخصی",
  unknown: "وضعیت منبع نامشخص",
};
const runLabels = { complete: "کامل", partial: "ناقص", failed: "ناموفق", stopped: "متوقف‌شده", running: "در حال اجرا", unknown: "نامشخص" };
const date = (value) => {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime()) ? dateFormat.format(parsed) : "نامشخص";
};

export function listingAvailabilityLabel(evidence) {
  return availabilityLabels[evidence?.availability] || availabilityLabels.unknown;
}

export default function ListingEvidence({ evidence, compact = false }) {
  return <section className={`listing-evidence${compact ? " listing-evidence--compact" : ""}`} aria-label="تازگی و وضعیت فایل">
    <p className="listing-evidence__status">{listingAvailabilityLabel(evidence)}</p>
    <dl>
      <div><dt>آخرین بررسی جزئیات</dt><dd>{date(evidence?.lastDetailCheckAt)}</dd></div>
      <div><dt>آخرین تغییر مشاهده‌شده</dt><dd>{date(evidence?.lastObservedChangeAt)}</dd></div>
      {!compact && <div><dt>آخرین مشاهده در نتایج</dt><dd>{date(evidence?.lastSeenAt)}</dd></div>}
      <div><dt>آخرین اجرای مرتبط</dt><dd>{runLabels[evidence?.run?.completeness] || "نامشخص"}{Number.isFinite(evidence?.run?.failedDetails) && evidence.run.failedDetails > 0 ? ` · ${new Intl.NumberFormat("fa-IR").format(evidence.run.failedDetails)} جزئیات ناموفق` : ""}</dd></div>
    </dl>
    {!compact && <p className="listing-evidence__note">آخرین مشاهده در فهرست با بررسی دوبارهٔ قیمت و جزئیات تفاوت دارد؛ غیبت از نتایج نیز به‌تنهایی حذف قطعی آگهی نیست.</p>}
  </section>;
}
