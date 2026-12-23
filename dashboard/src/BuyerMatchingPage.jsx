import { ListingAssignment, useListingAssignments } from "./ListingAssignment.jsx";
import DynamicSelect from "./DynamicSelect.jsx";
import { categoryLabel, listingText, listingTitle } from "./listingLabels.js";
import { useEffect, useMemo, useState } from "react";
import { AppFooter, AppHeader, formatMoney, Icon, injectGlobalCSS } from "./shared.jsx";
import { buyerRequirementFromHash, buyerSearchPayload } from "./buyerMatchLink.js";

const amenityLabels = {
  elevator: "آسانسور", parking: "پارکینگ", storage: "انباری", balcony: "بالکن",
  rooftop: "روف‌گاردن", lobby: "لابی", doorman: "سرایدار", security: "نگهبانی",
  pool: "استخر", sauna: "سونا", gym: "باشگاه", centralAntenna: "آنتن مرکزی",
  airConditioning: "سرمایش", heating: "گرمایش",
};

const initialRequirement = {
  transactionType: "buy", propertyTypes: ["buy-residential-apartment"], locations: [],
  minPrice: "", maxPrice: "", minDeposit: "", maxDeposit: "", minRent: "", maxRent: "",
  minArea: "", maxArea: "", minRooms: "", maxBuildingAge: "",
  requiredAmenities: [], optionalAmenities: [], urgency: "normal", financingStatus: "unknown",
};

const formatNumber = (value) => value != null && Number.isFinite(Number(value))
  ? new Intl.NumberFormat("fa-IR").format(Number(value)) : "—";

function SelectField({ id, label, ...selectProps }) {
  return (
    <div className="buyer-field">
      <label htmlFor={id}>{label}</label>
      <DynamicSelect id={id} label={label} {...selectProps} />
    </div>
  );
}

function NumberField({ label, value, onChange, placeholder }) {
  return <label className="buyer-field"><span>{label}</span><input inputMode="numeric" min="0" type="number" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>;
}

const matchReasonLabels = {
  "price-close-to-demand": "قیمت متناسب با بودجه",
  "area-close-to-demand": "متراژ متناسب با درخواست",
  "financing-friendly-terms": "شرایط مناسب تأمین مالی",
  "promising-market-score": "امتیاز مناسب بازار",
};

function matchReasonText(reason) {
  if (reason.startsWith("optional-amenities:")) {
    return reason.slice("optional-amenities:".length).split(",").map(key => amenityLabels[key] || key).join("، ");
  }
  return matchReasonLabels[reason] || reason.replaceAll("-", " ");
}

function MatchCard({ match, assignments }) {
  const { listing, marketScore } = match;
  const image = listing.images?.find(item => item?.thumbnailUrl || item?.url);
  const [brokenImage, setBrokenImage] = useState("");
  const imageUrl = image?.thumbnailUrl || image?.url;
  const showImage = imageUrl && imageUrl !== brokenImage;
  const detailsUrl = `/listing/${encodeURIComponent(listing.token)}`;
  const rental = listing.subcategory?.startsWith("rent-") || listing.pricing?.deposit != null || listing.pricing?.rent != null;
  return <article className="buyer-result-card">
    <header className="buyer-result-heading">
      {showImage && <img className="buyer-result-image" src={imageUrl} alt={listingText(image.alt)} width="110" height="94"
        loading="lazy" decoding="async" onError={() => setBrokenImage(imageUrl)} />}
      <div className="buyer-result-identity">
        <small><Icon name="location" size={14} />{listing.neighborhood || "محله نامشخص"}</small>
        <h2><a href={detailsUrl}>{listingTitle(listing.title)}</a></h2>
      </div>
      <div className="buyer-result-score" aria-label={`امتیاز تطبیق ${formatNumber(match.matchScore)} از ۱۰۰`}>
        <strong>{formatNumber(match.matchScore)}</strong><span>تطبیق</span>
      </div>
    </header>
    <div className="buyer-result-pricing">{rental ? <>
      <div><span>ودیعه</span><strong>{formatMoney(listing.pricing?.deposit)}</strong></div>
      <div><span>اجارهٔ ماهانه</span><strong>{formatMoney(listing.pricing?.rent)}</strong></div>
    </> : <div><span>قیمت کل</span><strong>{formatMoney(listing.pricing?.price)}</strong></div>}</div>
      <dl className="buyer-result-facts">
        <div><dt>متراژ</dt><dd>{formatNumber(listing.property?.area)} متر</dd></div>
        <div><dt>اتاق</dt><dd>{formatNumber(listing.property?.rooms)}</dd></div>
        <div><dt>سال ساخت</dt><dd>{formatNumber(listing.property?.constructionYear)}</dd></div>
        <div><dt>امتیاز بازار</dt><dd>{formatNumber(marketScore?.recommendation)}</dd></div>
      </dl>
      <div className="buyer-result-reasons">
        {match.reasons.length ? match.reasons.map((reason) => <span key={reason}>{matchReasonText(reason)}</span>) : <span>مطابق فیلترهای الزامی</span>}
      </div>
    <div className="buyer-result-actions">
      <a href={detailsUrl}>مشاهده جزئیات آگهی <span aria-hidden="true">←</span></a>
      <ListingAssignment token={listing.token} assignments={assignments} removed={listing.lifecycle?.status === "removed"} />
    </div>
  </article>;
}

export default function BuyerMatchingPage() {
  const [requirement, setRequirement] = useState(initialRequirement);
  const [options, setOptions] = useState({ propertyTypes: [], locations: [], amenities: [] });
  const [locationInput, setLocationInput] = useState("");
  const [matches, setMatches] = useState([]);
  const assignments = useListingAssignments(matches.map(match => match.listing.token));
  const [summary, setSummary] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    injectGlobalCSS();
    fetch("/buyer-matches/options", { headers: { accept: "application/json" } })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
      .then(setOptions).catch((caught) => setError(caught.message));
  }, []);

  const payload = useMemo(() => buyerSearchPayload(requirement), [requirement]);

  const change = (key) => (value) => setRequirement((current) => ({ ...current, [key]: value }));
  const toggleAmenity = (key, target) => setRequirement((current) => {
    const other = target === "requiredAmenities" ? "optionalAmenities" : "requiredAmenities";
    const exists = current[target].includes(key);
    return {
      ...current,
      [target]: exists ? current[target].filter((item) => item !== key) : [...current[target], key],
      [other]: current[other].filter((item) => item !== key),
    };
  });
  const addLocation = () => {
    const value = locationInput.trim();
    if (!value || requirement.locations.includes(value)) return;
    setRequirement((current) => ({ ...current, locations: [...current.locations, value] }));
    setLocationInput("");
  };

  const search = async ({ append = false, override = null } = {}) => {
    setLoading(true); setError(null);
    try {
      const response = await fetch("/buyer-matches/search", {
        method: "POST", headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({ requirement: override ? buyerSearchPayload(override) : payload, page: { limit: 30, cursor: append ? cursor : null } }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || `HTTP ${response.status}`);
      setMatches((current) => append ? [...current, ...body.matches] : body.matches);
      setSummary({ total: body.total, evaluated: body.evaluated, truncated: body.truncated, model: body.model });
      setCursor(body.nextCursor);
    } catch (caught) { setError(caught.message); } finally { setLoading(false); }
  };

  useEffect(() => {
    const linked = buyerRequirementFromHash(window.location.hash, initialRequirement);
    if (!linked) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setRequirement(linked);
    void search({ override: linked });
    // The link is consumed only on initial navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <><AppHeader active="matching" /><main id="main-content" tabIndex={-1} className="buyer-page" dir="rtl">
    <header className="buyer-header">
      <div><a href="/catalog">بازگشت به آگهی‌ها</a><p>تطبیق تقاضای خریدار</p><h1>فایل مناسب را از میان داده‌های بازار پیدا کنید</h1>
        <span>فیلترهای الزامی در MongoDB اجرا می‌شوند و فقط حداکثر ۵۰۰ نامزد برای امتیاز تطبیق بررسی می‌شود.</span></div>
      {summary && <div className="buyer-summary"><strong>{formatNumber(summary.total)}</strong><span>فایل منطبق با شروط اصلی</span><small>{formatNumber(summary.evaluated)} فایل امتیازدهی شد</small></div>}
    </header>

    <form className="buyer-form" onSubmit={(event) => { event.preventDefault(); void search(); }}>
      <section><h2>نوع معامله و بودجه</h2><div className="buyer-grid">
        <SelectField
          id="buyer-transaction" label="نوع معامله" value={requirement.transactionType}
          onChange={change("transactionType")}
          options={[{ value: "buy", label: "خرید" }, { value: "rent", label: "رهن و اجاره" }]}
        />
        <SelectField
          id="buyer-property-type" label="نوع ملک" value={requirement.propertyTypes[0] || ""}
          onChange={(value) => change("propertyTypes")(value ? [value] : [])}
          options={[{ value: "", label: "همه انواع" }, ...options.propertyTypes.map((value) => ({ value, label: categoryLabel(value) }))]}
          searchable
        />
        {requirement.transactionType === "buy" ? <><NumberField label="حداقل قیمت" value={requirement.minPrice} onChange={change("minPrice")} placeholder="تومان" /><NumberField label="حداکثر قیمت" value={requirement.maxPrice} onChange={change("maxPrice")} placeholder="تومان" /></> : <>
          <NumberField label="حداقل ودیعه" value={requirement.minDeposit} onChange={change("minDeposit")} placeholder="تومان" /><NumberField label="حداکثر ودیعه" value={requirement.maxDeposit} onChange={change("maxDeposit")} placeholder="تومان" />
          <NumberField label="حداقل اجاره" value={requirement.minRent} onChange={change("minRent")} placeholder="تومان" /><NumberField label="حداکثر اجاره" value={requirement.maxRent} onChange={change("maxRent")} placeholder="تومان" /></>}
      </div></section>

      <section><h2>موقعیت و مشخصات ملک</h2><div className="buyer-location-row">
        <SelectField
          id="buyer-location" label="افزودن محله" value={locationInput} onChange={setLocationInput}
          options={options.locations.map((value) => ({ value, label: value }))}
          placeholder="نام محله را وارد یا انتخاب کنید" searchable allowCustom
        />
        <button type="button" onClick={addLocation}>افزودن</button>
      </div>
        <div className="buyer-chips">{requirement.locations.map((item) => <button type="button" key={item} onClick={() => setRequirement((current) => ({ ...current, locations: current.locations.filter((value) => value !== item) }))}>{item}<span aria-hidden="true">×</span></button>)}</div>
        <div className="buyer-grid"><NumberField label="حداقل متراژ" value={requirement.minArea} onChange={change("minArea")} /><NumberField label="حداکثر متراژ" value={requirement.maxArea} onChange={change("maxArea")} /><NumberField label="حداقل اتاق" value={requirement.minRooms} onChange={change("minRooms")} /><NumberField label="حداکثر سن بنا" value={requirement.maxBuildingAge} onChange={change("maxBuildingAge")} /></div>
      </section>

      <section><h2>امکانات</h2><p className="buyer-help">هر امکان را می‌توانید الزامی یا ترجیحی کنید.</p><div className="buyer-amenities">{options.amenities.map((key) => <div key={key}><strong>{amenityLabels[key] || key}</strong><button type="button" className={requirement.requiredAmenities.includes(key) ? "is-active" : ""} onClick={() => toggleAmenity(key, "requiredAmenities")}>الزامی</button><button type="button" className={requirement.optionalAmenities.includes(key) ? "is-active is-optional" : ""} onClick={() => toggleAmenity(key, "optionalAmenities")}>ترجیحی</button></div>)}</div></section>

      <section><h2>وضعیت تقاضا</h2><div className="buyer-grid">
        <SelectField
          id="buyer-urgency" label="فوریت" value={requirement.urgency} onChange={change("urgency")}
          options={[
            { value: "low", label: "کم" }, { value: "normal", label: "عادی" },
            { value: "high", label: "زیاد" }, { value: "immediate", label: "فوری" },
          ]}
        />
        <SelectField
          id="buyer-financing" label="وضعیت تأمین مالی" value={requirement.financingStatus} onChange={change("financingStatus")}
          options={[
            { value: "unknown", label: "نامشخص" }, { value: "ready", label: "آماده" },
            { value: "needs_financing", label: "نیازمند تأمین مالی" }, { value: "not_ready", label: "آماده نیست" },
          ]}
        />
      </div></section>
      {error && <p className="buyer-error" role="alert">خطا: {error}</p>}
      <div className="buyer-actions"><button type="submit" disabled={loading}>{loading ? "در حال جست‌وجو…" : "پیدا کردن فایل‌ها"}</button><button type="button" onClick={() => { setRequirement(initialRequirement); setMatches([]); setSummary(null); setCursor(null); }}>پاک کردن فرم</button></div>
    </form>

    <section className="buyer-results" aria-live="polite">
      {matches.map((match) => <MatchCard key={match.listing.token} match={match} assignments={assignments} />)}
      {!loading && summary && !matches.length && <div className="buyer-empty"><h2>فایلی پیدا نشد</h2><p>محدوده بودجه، محله یا امکانات الزامی را کمی بازتر کنید.</p></div>}
      {cursor && <button className="buyer-load-more" type="button" disabled={loading} onClick={() => void search({ append: true })}>نمایش نتایج بیشتر</button>}
    </section>
  </main><AppFooter /></>;
}
