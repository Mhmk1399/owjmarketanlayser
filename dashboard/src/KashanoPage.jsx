import BuyerMatches from "./BuyerMatches.jsx";
import { useEffect, useRef, useState } from "react";
import { AppHeader, AppFooter, Icon, formatNumber as num, formatYear, formatTime } from "./shared.jsx";
import ListingImageGallery from "./ListingImageGallery.jsx";
import "./KashanoPage.css";

const states = { all: "همه آگهی‌ها", ready: "جزئیات دریافت شده", pending: "در صف دریافت", issue: "نیازمند بررسی" };
const deals = { SALE_OR_EXCHANGE: "فروش یا معاوضه", ADVANCE_SALE: "پیش‌فروش" };
const options = {
  deal: { "": "همه معاملات", ...deals },
  missing: { "": "همه اطلاعات", images: "بدون تصویر", description: "بدون توضیحات", contactNumber: "بدون شماره تماس",
    contactName: "بدون نام تماس", coordinates: "بدون مختصات" },
  sort: { latest: "آخرین دریافت", high: "بیشترین قیمت", low: "کمترین قیمت", largest: "بیشترین متراژ" },
};
const initial = { status: "all", q: "", page: 1, sort: "latest", deal: "", missing: "" };
const labels = {
  ...deals, APARTMENT: "آپارتمان", VILA: "ویلا", VILLA: "ویلا", LAND: "زمین", KOLANGI: "کلنگی",
  NORTH: "شمالی", SOUTH: "جنوبی", EAST: "شرقی", WEST: "غربی", NONE: "ندارد",
  TAK_BARG: "تک‌برگ", TAKHLIE: "تخلیه", SANG: "سنگ", LAMINATE: "لمینت", MDF: "ام‌دی‌اف",
  IRANI_FARANGI: "ایرانی و فرنگی", IRANI: "ایرانی", FARANGI: "فرنگی",
  ANBARI: "انباری", OPENKITCHEN: "آشپزخانه اُپن", BALKON: "بالکن", CLOSET: "کمد دیواری",
  RENOVATED: "بازسازی شده", ASANSOR: "آسانسور", PARKING: "پارکینگ", WATER_COOLER: "کولر آبی",
  BOILER: "شوفاژ", LEAD_STATE_ACTIVE: "فعال", KASHANO: "کاشانو",
  TARKIBI: "ترکیبی", SERAMIK: "سرامیک", EJARE: "در اجاره", RESIDING: "ساکن",
  UNIT_POSITION_FACING_SUN: "آفتاب‌گیر", UNIT_POSITION_STREET_SIDE: "سمت خیابان",
  UNIT_POSITION_FACING_FACADE: "رو به نما", PACKAGE: "پکیج", HIGLASS: "های‌گلاس",
  PARKET: "پارکت", CLOSEKITCHEN: "آشپزخانه بسته", HEATER: "بخاری", PARKING_MOTOR: "پارکینگ موتور",
  UNKNOWN: "نامشخص", METAL: "فلزی", DARDASTEGHDAM: "در دست اقدام", LOBI: "لابی",
  SPLIT: "اسپلیت", GAS_COOLER: "کولر گازی", TAVONI: "تعاونی", MANGOLEDR: "منگوله‌دار",
  GHOLNAMEI: "قولنامه‌ای", CENTRAL_ENGINE_ROOM: "موتورخانه مرکزی", GRANIT: "گرانیت",
  WATER_HEATER: "آبگرمکن", FIREPLACE: "شومینه", MOKET: "موکت", MOZAIK: "موزاییک",
  CENTRAL_ANTENNA: "آنتن مرکزی", PARKING_ANNOYING: "پارکینگ مزاحم", FAN_COIL: "فن‌کویل",
  WOOD: "چوبی", UNDERFLOOR_HEATING: "گرمایش از کف", HOME_SERAIDAR: "سرایداری",
  DUPLEX: "دوبلکس", MEMBRAN: "ممبران", ROOF_GARDEN: "روف گاردن", LAUNDRY: "رخت‌شوی‌خانه",
  LOBY_MAN: "لابی‌من", AJOR_SOFAL: "آجر سفال", LEAD_PRESENTATION_MAIN: "اصلی",
};

function initialFilters() {
  const params = new URLSearchParams(location.search);
  const filters = { ...initial };
  for (const [key, values] of Object.entries({ status: states, ...options })) {
    const value = params.get(key);
    if (value && Object.hasOwn(values, value)) filters[key] = value;
  }
  const page = Number(params.get("page"));
  if (Number.isInteger(page) && page > 0 && page <= 10000) filters.page = page;
  return filters;
}

function filterSuffix(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key !== "q" && value !== initial[key]) params.set(key, value);
  }
  return params.size ? "?" + params : "";
}

function title(item) {
  return item.property.area ? "آپارتمان " + num(item.property.area) + " متری" : "آپارتمان";
}

function Status({ item }) {
  return <span className="ka-status" data-status={item.status}>{states[item.status]}</span>;
}

function Prices({ item }) {
  return <dl className="ka-prices">
    {[["قیمت کل", item.price], ["قیمت هر متر", item.pricePerMeter]].map(([label, amount]) =>
      <div key={label}><dt>{label}</dt><dd>{amount == null ? "ثبت نشده" : <>{num(amount)} <small>تومان</small></>}</dd></div>)}
  </dl>;
}

function Specs({ item }) {
  const p = item.property;
  return <dl className="ka-specs">
    {[["متراژ", num(p.area)], ["اتاق", num(p.rooms)], ["طبقه", num(p.floor)], ["سال ساخت", formatYear(p.constructionYear)]]
      .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

function Card({ item, suffix }) {
  const href = "/kashano/" + encodeURIComponent(item.id) + suffix;
  const c = item.coverage;
  return <article className="ka-card">
    <div className="ka-line"><Status item={item} /><span>{deals[item.deal] || "نوع معامله نامشخص"}</span></div>
    <h2><a href={href}>{title(item)}</a></h2>
    <div className="ka-location"><Icon name="location" size={16}/>{item.neighborhood || "محله ثبت نشده"}</div>
    <Prices item={item} /><Specs item={item} />
    {c && <div className="ka-available">
      {[["contactNumber", "شماره تماس"], ["address", "نشانی"], ["description", "توضیحات"]].map(([key, label]) =>
        <span key={key} data-present={c[key]}><Icon name={c[key] ? "check" : "close"} size={14}/>
          {label}<span className="sr-only">{c[key] ? " ثبت شده" : " ثبت نشده"}</span></span>)}
    </div>}
    <div className="ka-foot">
      <span><Icon name="photo" size={17}/>{!c ? "تصویر بررسی نشده" : c.images ? num(c.images) + " تصویر" : "بدون تصویر"}</span>
      <a className="ka-return" href={href}>مشاهده جزئیات <Icon name="back" size={17}/></a>
    </div>
  </article>;
}

async function readKashanoResponse(response) {
  if (response.ok) return response.json();
  const body = await response.json().catch(() => null);
  const error = new Error("Kashano request failed");
  error.status = response.status;
  if (typeof body?.requestId === "string" && /^[a-f0-9-]{36}$/i.test(body.requestId)) {
    error.requestId = body.requestId;
  }
  throw error;
}

function RequestError({ error, children }) {
  const message = [401, 403].includes(error.status)
    ? "برای مشاهده آگهی‌های کاشانو به دسترسی مدیر نیاز دارید."
    : error.status === 404 ? "این آگهی در فهرست کاشانو پیدا نشد." : "دریافت اطلاعات کاشانو ممکن نشد.";
  return <div className="ka-empty" role="alert">
    {message} {error.status && <bdi dir="ltr">HTTP {error.status}</bdi>}
    {error.requestId && <p>شناسه درخواست <code dir="ltr">{error.requestId}</code>{" "}
      <Copy label="شناسه درخواست" value={error.requestId}/></p>}
    {children}
  </div>;
}

function Catalog() {
  const [filters, setFilters] = useState(initialFilters);
  const [query, setQuery] = useState("");
  const [tick, setTick] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(true);
  const suffix = filterSuffix(filters);
  const top = useRef(null);
  const update = patch => setFilters(prev => ({ ...prev, page: 1, ...patch }));
  const reset = () => { setQuery(""); setFilters(initial); };
  // Keep the selected filters and page on refresh/back without putting
  // arbitrary search text into the URL or browser history.
  useEffect(() => {
    history.replaceState(history.state, "", "/kashano" + suffix);
  }, [suffix]);
  useEffect(() => {
    if (query === filters.q) return;
    const timer = setTimeout(() => update({ q: query }), 300);
    return () => clearTimeout(timer);
  }, [query, filters.q]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setError(null);
    fetch("/api/admin/kashano?" + new URLSearchParams(filters), {
      signal, cache: "no-store", credentials: "same-origin",
    }).then(readKashanoResponse).then(result => {
      if (signal.aborted) return;
      const last = Math.max(1, Math.ceil(result.totals[filters.status] / result.pageSize));
      if (filters.page > last) return update({ page: last });
      setData(result);
    }).catch(err => {
      if (signal.aborted) return;
      setData(null);
      setError(err);
    }).finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [filters, tick]);

  const pages = data ? Math.ceil(data.totals[filters.status] / data.pageSize) : 0;
  function go(page) {
    update({ page });
    top.current.scrollIntoView({ block: "start" });
  }
  return <>
      <div className="ka-head"><div>
        <h1>آگهی‌های کاشانو</h1>
        <p>آپارتمان‌های فروش و پیش‌فروش · ۲۹ محدوده تهران</p>
      </div>
      <div className="ka-refresh"><span>آخرین بررسی {formatTime(data?.lastPollAt)}</span>
        <button disabled={busy} onClick={() => setTick(tick + 1)}><Icon name="refresh" size={16}/>به‌روزرسانی</button></div></div>
      <section className="ka-tools" ref={top} aria-label="فیلترهای آگهی">
        <div className="ka-tabs">{Object.entries(states).map(([key, label]) =>
          <button key={key} aria-pressed={filters.status === key} onClick={() => update({ status: key })}>
            {label}<b>{num(data?.totals[key])}</b>
          </button>)}</div>
        <div className="ka-controls">
          <label><Icon name="search" size={18}/><input aria-label="جستجو" type="search" placeholder="جستجوی محله یا شناسه آگهی"
            value={query} maxLength={100} onChange={e => setQuery(e.target.value)}/></label>
          {Object.entries(options).map(([key, values], i) => <select key={key} value={filters[key]}
            aria-label={["نوع معامله", "اطلاعات ناقص", "مرتب‌سازی"][i]} onChange={e => update({ [key]: e.target.value })}>
            {Object.entries(values).map(([val,label]) => <option value={val} key={val}>{label}</option>)}
          </select>)}
          <button className="ka-reset" onClick={reset}>پاک کردن</button>
        </div>
      </section>
      {filters.missing && <p className="ka-note">این فیلتر فقط آگهی‌هایی را نشان می‌دهد که جزئیات آن‌ها بررسی شده است.</p>}
      {error ? <RequestError error={error}><button onClick={() => setTick(tick+1)}>تلاش دوباره</button></RequestError>
        : !data?.listings.length ? <div className="ka-empty" role="status">{busy ? "در حال دریافت آگهی‌ها…" : "آگهی مطابق این فیلترها پیدا نشد."}</div>
        : <section aria-label="فهرست آگهی‌ها" className="ka-grid" aria-busy={busy}>
          {data.listings.map(item => <Card key={item.id} item={item} suffix={suffix} />)}
        </section>}
      {pages > 1 && <nav aria-label="صفحات" className="ka-pager">
        <button disabled={filters.page <= 1 || busy} onClick={() => go(filters.page-1)}>قبلی</button>
        صفحه {num(filters.page)} از {num(pages)}
        <button disabled={filters.page >= pages || busy} onClick={() => go(filters.page+1)}>بعدی</button>
      </nav>}
    </>;
}

function text(value) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function formatValue(value) {
  if (Array.isArray(value)) return value.map(formatValue).filter(Boolean).join("، ");
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (typeof value === "number") return num(value);
  const raw = text(value?.name ?? value);
  return Object.hasOwn(labels, raw) ? labels[raw] : raw;
}

function Fields({ rows, single = false }) {
  return <dl className={single ? "ka-fields ka-single" : "ka-fields"}>
    {rows.map(([label, value]) => {
      const shown = formatValue(value);
      return <div key={label}><dt>{label}</dt>
        <dd>{shown ? <bdi>{shown}</bdi> : <span className="ka-none">نامشخص</span>}</dd>
      </div>;
    })}
  </dl>;
}

function Copy({ value, label }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2500);
    return () => clearTimeout(timer);
  }, [status]);
  return <button className="ka-copy" aria-label={"کپی " + label} type="button" onClick={async () => {
    try { await navigator.clipboard.writeText(value); setStatus("کپی شد"); }
    catch { setStatus("کپی نشد"); }
  }}><span aria-live="polite">{status || "کپی"}</span></button>;
}

function Phone({ label, value }) {
  const phone = text(value);
  const digits = phone.replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))
    .replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[() -]/g, "");
  return <div><dt>{label}</dt><dd className="ka-phone">
    {phone ? <>
      {/^\+?\d{3,16}$/.test(digits)
        ? <a href={"tel:" + digits} dir="ltr">{phone}</a> : <bdi dir="ltr">{phone}</bdi>}
      <Copy label={label} value={phone}/>
    </> : <span className="ka-none">شماره‌ای در پاسخ نیست</span>}
  </dd></div>;
}

function Contact({ detail, summary, pending }) {
  const sources = [detail?.lead?.contact, detail?.contact, summary?.lead?.contact, summary?.contact];
  const field = key => sources.map(contact => text(contact?.[key])).find(Boolean);
  return <section className="ka-panel ka-contact">
    <h2>اطلاعات تماس</h2>
    {pending && !detail && !sources.some(Boolean)
      ? <p>اطلاعات تماس پس از دریافت جزئیات نمایش داده می‌شود.</p>
      : <dl className="ka-fields ka-single">
      <div><dt>نام مخاطب</dt><dd><bdi>{field("name") || "نامشخص"}</bdi></dd></div>
      <Phone label="شماره تماس" value={field("tel1")}/>
      {field("tel2") && <Phone label="شماره دوم" value={field("tel2")}/>}
      {field("visitPerson") && <div><dt>مسئول بازدید</dt><dd><bdi>{field("visitPerson")}</bdi></dd></div>}
      {field("visitTel") && <Phone label="تلفن بازدید" value={field("visitTel")}/>}
    </dl>}
  </section>;
}

function mediaUrl(value, kind) {
  const path = text(value?.url ?? value);
  if (!/^https?:\/\/pics\.kashano\.ir\/[a-zA-Z0-9_/-]+\.[a-zA-Z0-9]+$/i.test(path)) return null;
  const extensions = kind === "image" ? /\.(jpe?g|png|avif|webp)$/i : /\.(mp4|webm)$/i;
  return extensions.test(path) ? path.replace(/^http:/i, "https:") : null;
}

function Media({ data, name }) {
  const images = Array.isArray(data.images) ? data.images : [];
  const videos = Array.isArray(data.videos) ? data.videos : [];
  const photos = images.map(item => mediaUrl(item, "image")).filter(Boolean).map(url => ({ url }));
  const clips = videos.map(item => mediaUrl(item, "video")).filter(Boolean);
  return <>
    {photos.length ? <ListingImageGallery images={photos} title={name}/> :
      <p className="ka-media-empty"><Icon name="photo" size={20} />
        {images.length ? "تصاویر این آگهی قابل نمایش نیستند." : "این آگهی تصویر ندارد."}</p>}
    {clips.length > 0 && <section className="ka-panel">
      <h2>ویدیوهای ملک</h2>
      {clips.map((src,i) => <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="ka-return">
        ویدیو {num(i+1)}<Icon name="external" size={16}/></a>)}
    </section>}
  </>;
}

function Record({ record }) {
  const { listing: item, detail, summary, summaryAt, detailAt } = record;
  const data = { ...summary, ...detail };
  const lead = { ...summary?.lead, ...detail?.lead };
  const addr = { ...summary?.address, ...detail?.address };
  const price = { ...summary?.lead?.price, ...detail?.lead?.price };
  const p = item.property;
  const description = (Array.isArray(lead.dscr) ? lead.dscr : [lead.dscr]).map(text).filter(Boolean).join("\n");
  const place = [item.city, item.neighborhood].filter(Boolean).join("، ");
  const name = title(item);
  return <>
    <div className="ka-head">
      <div><h1>{name}</h1><p>{[place, deals[item.deal]].filter(Boolean).join(" · ")}</p></div>
      <Status item={item}/>
    </div>
    {!detail && <p className="ka-note" role="status">{item.status === "pending"
      ? "این آگهی در صف دریافت جزئیات است. فعلاً اطلاعات خلاصه آگهی را می‌بینید."
      : "نسخه کامل این آگهی در دسترس نیست. اطلاعات موجود نمایش داده می‌شود."}</p>}
    <div className="ka-detail">
      <div className="ka-side">
        <Contact detail={detail} summary={summary} pending={item.status === "pending"}/>
        <section className="ka-panel">
          <h2>قیمت و مشخصات اصلی</h2>
          <Prices item={item}/><Specs item={item}/>
          <Fields single rows={[
            ["امکان معاوضه", price.canExchange], ["وضعیت سکونت", lead.fillState],
            ["تعداد طبقات", p.totalFloors], ["واحد در هر طبقه", p.unitsPerFloor],
          ]}/>
          {[price.desc, price.exchangeCondition, lead.commissionTerms].map(text).filter(Boolean)
            .map((value, i) => <p key={i}>{value}</p>)}
        </section>
        <section className="ka-panel">
          <h2>نشانی ملک</h2>
          <Fields single rows={[
            ["استان", addr.state], ["شهر", addr.city || item.city], ["محله", addr.area || item.neighborhood],
            ["محدوده", addr.generic], ["نشانی خصوصی", addr.aPrivate], ["پلاک", addr.plaq], ["واحد", addr.unitNo],
            ["عرض جغرافیایی", text(addr.latitude)], ["طول جغرافیایی", text(addr.longitude)],
          ]}/>
        </section>
      </div>
      <div className="ka-body">
        <Media data={data} name={name}/>
        <section className="ka-panel">
          <h2>توضیحات آگهی</h2><p>{description || "توضیحی در پاسخ کاشانو وجود ندارد."}</p>
        </section>
        <section className="ka-panel">
          <h2>مشخصات و امکانات</h2>
          <Fields rows={[
            ["پارکینگ", data.parking ?? item.amenities.parking], ["آسانسور", item.amenities.elevator],
            ["انباری", item.amenities.storage], ["بالکن", item.amenities.balcony],
            ["سند", data.sanadState], ["جهت ساختمان", data.direction],
            ["نما", data.viewMaterial], ["کف‌پوش", data.flooring], ["کابینت", data.cabinet], ["سرویس بهداشتی", data.toilet],
            ["خط تلفن", data.phoneLines], ["ارتفاع سقف", data.ceilHeight],
          ]}/>
          <Fields single rows={[["تأسیسات", data.tasisat], ["امکانات", data.facilities], ["مناسب برای", data.fitfor],
            ...(data.fitforOther ? [["سایر کاربری‌ها", data.fitforOther]] : []),
            ...(data.sanadStateMore?.length ? [["جزئیات سند", data.sanadStateMore]] : []),
            ...(data.floor?.length > 1 ? [["طبقات ملک", data.floor]] : []),
          ]}/>
        </section>
        <section className="ka-panel">
          <h2>اطلاعات فایل</h2>
          <div className="ka-id"><span>شناسه کاشانو</span><code dir="ltr">{item.id}</code>
            <Copy value={item.id} label="شناسه کاشانو"/></div>
          <Fields rows={[
            ["کد فایل", text(lead.code)], ["کد محله", text(item.areaId)], ["وضعیت فایل", lead.state], ["منبع", lead.ownership],
            ["نوع ملک", data.eType], ["مالک سازنده است", lead.ownerIsBuilder],
            ["نوع ارائه", lead.presentation], ["زمان مرتب‌سازی در کاشانو", formatTime(lead.sortTime)],
            ["دریافت خلاصه", formatTime(summaryAt || item.seenAt)], ["دریافت جزئیات", formatTime(detailAt || item.fetchedAt)],
          ]}/>
        </section>
      </div>
    </div>
  </>;
}

function DetailPage({ id }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError(null);
    setRecord(null);
    fetch("/api/admin/kashano/" + encodeURIComponent(id), {
      signal, cache: "no-store", credentials: "same-origin", referrerPolicy: "no-referrer",
    }).then(readKashanoResponse).then(body => {
      if (body.listing?.id !== id) throw new Error("invalid-record");
      if (!signal.aborted) setRecord(body);
    }).catch(err => {
      if (signal.aborted) return;
      setError(err);
    });
    return () => controller.abort();
  }, [id, attempt]);
  return <>
    <div className="ka-line ka-back">
      <a className="ka-return" href={"/kashano" + filterSuffix(initialFilters())}><Icon name="arrow" size={16}/>همه آگهی‌های کاشانو</a>
      <button disabled={!record && !error} onClick={() => setAttempt(n => n + 1)}><Icon name="refresh" size={16}/>به‌روزرسانی</button>
    </div>
    {error ? <RequestError error={error}/> :
      record ? <>
        <Record record={record}/>
        {record.listing.status === "ready" && <BuyerMatches token={`kashano_${id}`}/>}
      </> : <div className="ka-empty" role="status">در حال دریافت اطلاعات آگهی…</div>}
  </>;
}

export default function KashanoPage({ leadId }) {
  return <div className="ka" dir="rtl">
    <AppHeader active="kashano"/>
    <main id="main-content" tabIndex={-1}>
      {leadId ? <DetailPage key={leadId} id={leadId}/> : <Catalog/>}
    </main>
    <AppFooter/>
  </div>;
}
