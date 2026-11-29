import{a as e,r as t}from"./index-BxYJJAWx.js";import{a as n,c as r,f as i,l as a,n as o,p as s,s as c,t as l}from"./shared-BLhbLugQ.js";import{t as u}from"./DynamicSelect-BzVQq1Q4.js";import{n as d,t as f}from"./ListingAssignment-DVeHN6VF.js";import{n as p,t as m}from"./listingLabels-CQADkpIM.js";var h=e(),g=t(),_={active:`فعال`,"not-seen":`دیده‌نشده`,"possibly-removed":`احتمال حذف`,removed:`حذف‌شده`},v={"scoring-ready":`آماده امتیازدهی`,"history-only":`فقط سابقه`},y={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`};function b({listing:e,href:t}){let r=e.images?.[0],[i,o]=(0,h.useState)([]),s=[r?.thumbnailUrl,r?.url].find(e=>e&&!i.includes(e)),c=e.lifecycle?.status||`unknown`,l=e.imageCount??e.images?.length??0;return(0,g.jsxs)(`div`,{className:`file-cover${s?` file-cover--photo`:``}`,children:[s&&(0,g.jsx)(`a`,{href:t,tabIndex:-1,"aria-label":`مشاهدهٔ ${e.title||`آگهی`}`,children:(0,g.jsx)(`img`,{src:s,alt:r.alt||``,loading:`lazy`,decoding:`async`,onError:()=>o(e=>[...e,s])})}),(0,g.jsxs)(`div`,{className:`file-cover__labels`,children:[(0,g.jsx)(`span`,{className:`file-status`,"data-status":c,children:_[c]||`وضعیت نامشخص`}),(0,g.jsxs)(`span`,{className:`file-photos`,children:[(0,g.jsx)(n,{name:`photo`,size:15}),l>0?`${a(l)} تصویر`:`بدون تصویر`]})]})]})}function x({listing:e}){let t=e.pricing||{},n=Number.isFinite(t.deposit)||Number.isFinite(t.rent)||/rent/.test(e.subcategory||``)?[[`ودیعه`,t.deposit],[`اجاره`,t.rent]]:[[`قیمت کل`,t.price],[`هر متر`,t.pricePerMeter]];return(0,g.jsx)(`dl`,{className:`file-prices`,children:n.map(([e,t])=>(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:e}),(0,g.jsx)(`dd`,{children:Number.isFinite(t)?r(t):`اعلام نشده`})]},e))})}function ee({listing:e,assignments:t}){let r=`/listing/${encodeURIComponent(e.token)}`,o=e.property||{},s=[...new Set([e.neighborhood,e.district].filter(Boolean))].join(`، `),c=e.scenarioScore||e.marketScore,l=Object.entries(e.amenities||{}).filter(([,e])=>e===!0),u=[[`متراژ`,Number.isFinite(o.area)?`${a(o.area)} متر`:`—`],[`اتاق`,a(o.rooms)],[`طبقه`,a(o.floor)],[`ساخت`,i(o.constructionYear)]];return(0,g.jsxs)(`article`,{className:`catalog-card market-file`,children:[(0,g.jsx)(b,{listing:e,href:r}),(0,g.jsxs)(`div`,{className:`file-content`,children:[(0,g.jsxs)(`div`,{className:`file-heading`,children:[(0,g.jsxs)(`div`,{className:`file-heading__text`,children:[(0,g.jsxs)(`p`,{className:`file-location`,children:[(0,g.jsx)(n,{name:`location`,size:16}),s||`مکان نامشخص`]}),(0,g.jsx)(`h2`,{children:(0,g.jsx)(`a`,{href:r,children:e.title||`آگهی بدون عنوان`})})]}),c&&(0,g.jsxs)(`div`,{className:`file-score`,children:[(0,g.jsx)(`span`,{children:e.scenarioScore?.scenarioName||`امتیاز بازار`}),(0,g.jsx)(`strong`,{children:a(c.recommendation)}),Number.isFinite(c.rank)&&(0,g.jsxs)(`small`,{children:[`رتبهٔ `,a(c.rank)]})]})]}),(0,g.jsx)(x,{listing:e}),(0,g.jsx)(`dl`,{className:`file-specs`,children:u.map(([e,t])=>(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:e}),(0,g.jsx)(`dd`,{children:t})]},e))}),e.description&&(0,g.jsx)(`p`,{className:`file-description`,children:e.description}),(0,g.jsxs)(`div`,{className:`file-tags`,"aria-label":`نوع و ویژگی‌های آگهی`,children:[e.propertyDetails?.propertyType&&(0,g.jsx)(`span`,{children:e.propertyDetails.propertyType}),(0,g.jsx)(`span`,{children:y[e.advertiserType]||`آگهی‌دهنده نامشخص`}),(0,g.jsx)(`span`,{children:v[e.quality?.outcome]||`طبقه‌بندی‌نشده`}),l.slice(0,4).map(([e])=>(0,g.jsx)(`span`,{children:m[e]||e},e))]})]}),(0,g.jsxs)(`div`,{className:`file-actions`,children:[(0,g.jsx)(f,{token:e.token,assignments:t,removed:e.lifecycle?.status===`removed`}),(0,g.jsxs)(`a`,{className:`file-detail`,href:r,children:[`مشاهده جزئیات `,(0,g.jsx)(n,{name:`back`,size:17})]})]})]})}var S=40,te=[{value:`all`,label:`همه`},{value:`active`,label:`فعال`},{value:`not-seen`,label:`دیده‌نشده`},{value:`possibly-removed`,label:`احتمال حذف`},{value:`removed`,label:`حذف‌شده`}],ne=[{value:`all`,label:`همه وضعیت‌ها`},{value:`scoring-ready`,label:`آماده امتیازدهی`},{value:`history-only`,label:`فقط سابقه`}],re=[{value:`all`,label:`همه آگهی‌دهندگان`},{value:`personal`,label:`فایل شخصی`},{value:`real-estate-business`,label:`مشاور املاک`},{value:`unknown`,label:`نامشخص`}],ie=[{value:`all`,label:`همه رده‌ها`},{value:`strong-value`,label:`ارزش قوی`},{value:`promising`,label:`امیدبخش`},{value:`fair`,label:`منصفانه`},{value:`weak-value`,label:`ضعیف`}],ae=`
  .listings-page {
    --catalog-bg: ${c.bg};
    --catalog-surface: ${c.surface};
    --catalog-ink: ${c.text};
    --catalog-muted: ${c.textMuted};
    --catalog-border: ${c.borderMed};
    --catalog-primary: ${c.primary};
    --catalog-accent: ${c.secondary};
    min-width: 0;
    min-height: 100svh;
    background: ${c.bg};
    color: ${c.text};
    font-family: var(--font-family);
    direction: rtl;
    overflow-x: clip;
    text-align: right;
  }
  .listings-page *, .listings-page *::before, .listings-page *::after {
    box-sizing: border-box;
  }
  .listings-page :where(a, button, input, summary):focus-visible {
    outline: 3px solid rgba(102, 48, 141, .26);
    outline-offset: 3px;
  }
  .listings-page :where(button, input) {
    font: inherit;
  }
  .listings-page a { color: inherit; }
  .listings-page .listings-main {
    width: min(100%, 1360px);
    margin-inline: auto;
    padding: clamp(18px, 3.2vw, 42px) clamp(16px, 3vw, 34px) 72px;
  }
  .listings-page .listings-hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 22px;
    align-items: center;
    padding: clamp(23px, 3vw, 39px);
    margin: 0 0 22px;
    background: ${c.surface};
    border: 1px solid ${c.border};
    border-radius: 23px;
    box-shadow: ${c.shadow};
    position: relative;
    overflow: hidden;
  }
  .listings-page .listings-hero::before {
    content: '';
    position: absolute;
    inset-block: 18px;
    right: 0;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: ${c.primary};
  }
  .listings-page .listings-hero > div { min-width: 0; }
  .listings-page .location-kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border-radius: 999px;
    background: ${c.primaryBg};
    color: ${c.primary};
    font-size: 12px;
    font-weight: 700;
    line-height: 1.5;
  }
  .listings-page .listings-hero h1 {
    margin: 14px 0 9px;
    font-size: clamp(25px, 3.1vw, 36px);
    line-height: 1.5;
    font-weight: 900;
    letter-spacing: -.55px;
    color: ${c.text};
  }
  .listings-page .listings-hero p {
    max-width: 650px;
    margin: 0;
    color: ${c.textSec};
    font-size: 13px;
    line-height: 2;
  }
  .listings-page .listing-total {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 3px;
    min-width: 142px;
    min-height: 116px;
    padding: 14px 22px;
    background: ${c.raised};
    border: 1px solid ${c.border};
    border-radius: 18px;
    text-align: center;
  }
  .listings-page .listing-total strong {
    color: ${c.primary};
    font-size: clamp(29px, 3vw, 38px);
    line-height: 1.3;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-total span {
    color: ${c.textSec};
    font-size: 12px;
    font-weight: 650;
  }
  .listings-page .listing-filters {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: clamp(17px, 2.6vw, 28px);
    margin-bottom: 23px;
    border: 1px solid ${c.border};
    border-radius: 22px;
    background: ${c.surface};
    box-shadow: ${c.shadow};
  }
  .listings-page .listing-filters__toolbar {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    padding-bottom: 4px;
  }
  .listings-page .listing-filters__toolbar h2 {
    margin: 0;
    font-size: 17px;
    line-height: 1.6;
    font-weight: 850;
    color: ${c.text};
  }
  .listings-page .listing-filters__toolbar .listing-reset {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 42px;
    padding: 9px 15px;
    background: ${c.surface};
    border: 1px solid ${c.borderLight};
    border-radius: 11px;
    color: ${c.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: background .18s ease, border-color .18s ease, color .18s ease;
  }
  .listings-page .listing-filters__toolbar .listing-reset:hover {
    background: ${c.primaryBg};
    border-color: ${c.primaryBg2};
    color: ${c.primary};
  }
  .listings-page :is(.listing-filter, .listing-choice) {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    color: ${c.textSec};
    font-size: 12px;
    font-weight: 750;
  }
  .listings-page .listing-filter > span:first-child, .listings-page .listing-choice > label { line-height: 1.7; }
  .listings-page .listing-filter > input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 49px;
    padding: 10px 13px;
    color: ${c.text};
    background: ${c.surface};
    border: 1px solid ${c.borderLight};
    border-radius: 12px;
    outline: none;
    font-size: 13px;
    font-weight: 600;
    direction: rtl;
    transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
  }
  .listings-page .listing-filter > input::placeholder {
    color: #91949c;
    font-weight: 450;
  }
  .listings-page .listing-filter > input:hover,
  .listings-page .listing-range-card input:hover {
    border-color: #b8bbc4;
  }
  .listings-page .listing-filter > input:focus,
  .listings-page .listing-range-card input:focus {
    outline: none;
    border-color: ${c.primary};
    box-shadow: 0 0 0 3px rgba(102,48,141,.095);
  }
  .listings-page .listing-filter--search { position: relative; }
  .listings-page .listing-filter--search input { padding-inline-start: 42px; }
  .listings-page .listing-search__icon {
    position: absolute;
    inset-inline-start: 14px;
    bottom: 15px;
    display: inline-flex;
    color: ${c.textMuted};
    pointer-events: none;
  }
  .listings-page .listing-filter-chips { grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7px; }
  .listings-page .listing-filter-chips button { display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 10px;border:1px solid ${c.primaryBg2};border-radius:999px;background:${c.primaryBg};color:${c.primary};cursor:pointer;font:inherit;font-size:11px;font-weight:750; }
  .listings-page .scenario-filter-note { grid-column:1/-1;margin:-4px 0 0;color:${c.textMuted};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice { grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px;border:1px solid ${c.primaryBg2};border-radius:14px;background:${c.primaryBg}; }
  .listings-page .catalog-voice__copy { min-width:0; }
  .listings-page .catalog-voice__copy strong { display:block;color:${c.text};font-size:13px; }
  .listings-page .catalog-voice__copy p { margin:4px 0 0;color:${c.textSec};font-size:11px;line-height:1.8;overflow-wrap:anywhere; }
  .listings-page .catalog-voice__actions { display:flex;align-items:center;gap:8px; }
  .listings-page .catalog-voice__button { display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:9px 13px;border:1px solid ${c.primaryBg2};border-radius:11px;background:${c.surface};color:${c.primary};cursor:pointer;font:inherit;font-size:12px;font-weight:800; }
  .listings-page .catalog-voice__button:disabled { cursor:not-allowed;opacity:.5; }
  .listings-page .catalog-voice__button.is-recording { border-color:${c.redBg2};background:${c.redBg};color:${c.red}; }
  .listings-page .catalog-voice__button svg { flex:none; }
  .listings-page .catalog-voice__status { grid-column:1/-1;margin:0;color:${c.textSec};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice__status[data-error="true"] { color:${c.red}; }
  .listings-page .listing-filters__advanced {
    grid-column: 1 / -1;
    min-width: 0;
    margin-top: 2px;
    border: 1px solid ${c.borderMed};
    background: ${c.surfaceLight};
    border-radius: 15px;
  }
  .listings-page .listing-filters__advanced > summary {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 53px;
    padding: 12px 17px;
    list-style: none;
    cursor: pointer;
    font-size: 13px;
    font-weight: 800;
    color: ${c.text};
    user-select: none;
  }
  .listings-page .listing-filters__advanced > summary::-webkit-details-marker { display: none; }
  .listings-page .listing-filters__advanced > summary .listing-filters__count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 27px;
    height: 25px;
    padding: 2px 8px;
    border-radius: 8px;
    font-size: 11px;
    font-weight: 800;
    background: ${c.primaryBg};
    color: ${c.primary};
  }
  .listings-page .listing-filters__chevron {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    transition: transform .18s ease;
    color: ${c.textMuted};
  }
  .listings-page .listing-filters__advanced[open] .listing-filters__chevron {
    transform: rotate(180deg);
  }
  .listings-page .listing-filters__advanced-body {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 17px;
    padding: 21px;
    border-top: 1px solid ${c.border};
  }
  .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: span 2; }
  .listings-page .listing-range-card {
    grid-column: span 2;
    display: grid;
    grid-template-columns: minmax(0,1fr) minmax(0,1fr);
    gap: 10px;
    min-width: 0;
    margin: 0;
    padding: 14px;
    background: ${c.surface};
    border: 1px solid ${c.border};
    border-radius: 14px;
  }
  .listings-page .listing-range-card > strong {
    grid-column: 1/-1;
    color: ${c.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .listing-range-card > label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 7px;
    color: ${c.textMuted};
    font-size: 11px;
    font-weight: 700;
  }
  .listings-page .listing-range-card input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 45px;
    padding: 9px 10px;
    background: ${c.surface};
    border: 1px solid ${c.borderLight};
    border-radius: 10px;
    color: ${c.text};
    outline: 0;
    direction: rtl;
    font-size: 12px;
    font-weight: 600;
  }
  .listings-page .listing-range-card input::placeholder { color: #9296a1; font-weight: 450; }
  .listings-page .amenity-filter {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 15px 0 0;
    margin: 0;
    border: 0;
    border-top: 1px solid ${c.border};
    min-width: 0;
  }
  .listings-page .amenity-filter legend {
    padding: 0 0 11px;
    color: ${c.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .amenity-filter button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 43px;
    padding: 9px 16px;
    background: ${c.surface};
    border: 1px solid ${c.borderLight};
    border-radius: 11px;
    color: ${c.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: border-color .18s ease, background .18s ease, color .18s ease;
  }
  .listings-page .amenity-filter button:hover { border-color: ${c.primary}; color: ${c.primary}; }
  .listings-page .amenity-filter button.is-active {
    background: ${c.primaryBg};
    border-color: ${c.primaryBg2};
    color: ${c.primary};
  }
  .listings-page .amenity-filter button.is-active::before {
    content: '\\2713';
    display: inline-flex;
    align-items: center;
    margin-inline-end: 7px;
    font-size: 14px;
  }
  .listings-page .listing-results {
    display: flex;
    align-items: center;
    min-height: 47px;
    gap: 8px;
    margin: 0 1px 13px;
    color: ${c.textSec};
    font-size: 13px;
    line-height: 1.8;
    font-weight: 600;
  }
  .listings-page .catalog-pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 24px;
  }
  .listings-page .catalog-pagination button {
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid ${c.borderMed};
    border-radius: 8px;
    background: ${c.surface};
    color: ${c.text};
    cursor: pointer;
  }
  .listings-page .catalog-pagination button:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
  .listings-page .catalog-pagination span {
    color: ${c.textMuted};
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-results::before {
    content: '';
    display: inline-block;
    height: 8px;
    width: 8px;
    border-radius: 50%;
    background: ${c.secondary};
    flex: none;
  }
  .listings-page .catalog-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 350px), 1fr));
    align-items: start;
    gap: 17px;
  }
  .listings-page .location-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
    min-height: 135px;
    padding: 28px 18px;
    border: 1px solid ${c.border};
    border-radius: 19px;
    background: ${c.surface};
    color: ${c.textSec};
    text-align: center;
    font-size: 14px;
    font-weight: 650;
  }
  .listings-page .location-state:not(.location-state--error)::before {
    content: '';
    width: 20px;
    height: 20px;
    border: 2px solid ${c.primaryBg2};
    border-top-color: ${c.primary};
    border-radius: 50%;
    animation: owjCatalogSpin 750ms linear infinite;
    flex: none;
  }
  .listings-page .location-state--error {
    min-height: 120px;
    border-color: ${c.redBg2};
    background: ${c.redBg};
    color: ${c.red};
    overflow-wrap: anywhere;
  }
  .listings-page .catalog-empty {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 12px;
    min-height: 300px;
    padding: 36px 18px;
    background: ${c.surface};
    border: 1px solid ${c.border};
    border-radius: 20px;
    color: ${c.textSec};
    text-align: center;
  }
  .listings-page .catalog-empty svg { color: ${c.textMuted}; }
  .listings-page .catalog-empty h2 {
    margin: 0;
    color: ${c.text};
    font-size: 18px;
    line-height: 1.6;
    font-weight: 850;
  }
  .listings-page .catalog-empty p { margin: 0; font-size: 13px; line-height: 1.8; }
  .listings-page .catalog-empty button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 46px;
    padding: 11px 20px;
    border: 0;
    border-radius: 11px;
    background: ${c.primary};
    color: white;
    cursor: pointer;
    font-size: 13px;
    font-weight: 800;
  }
  @keyframes owjCatalogSpin { to { transform: rotate(360deg); } }
  @media (max-width: 1180px) {
    .listings-page .listing-filters {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .listings-page .listing-filter--search { grid-column: span 3; }
    .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: span 3; }
    .listings-page .listing-range-card { grid-column: span 3; }
  }
  @media (max-width: 640px) {
    .listings-page .listings-main { padding: 16px 14px 54px; }
    .listings-page .listings-hero {
      grid-template-columns: minmax(0, 1fr);
      gap: 17px;
      padding: 23px 20px;
      border-radius: 18px;
      margin-bottom: 14px;
    }
    .listings-page .listings-hero p { font-size: 12px; }
    .listings-page .listing-total {
      width: 100%;
      flex-direction: row;
      justify-content: space-between;
      min-height: 74px;
      text-align: right;
      padding: 12px 17px;
      border-radius: 13px;
    }
    .listings-page .listing-total strong { font-size: 29px; }
    .listings-page .listing-filters {
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 12px;
      padding: 16px;
      border-radius: 18px;
      margin-bottom: 14px;
    }
    .listings-page .listing-filters__toolbar { gap: 10px; }
    .listings-page .listing-filters__toolbar h2 { font-size: 15px; }
    .listings-page .listing-filters__toolbar .listing-reset { min-height: 41px; padding-inline: 10px; font-size: 11px; }
    .listings-page .listing-filter--search { grid-column: 1 / -1; }
    .listings-page .listing-filter--district { grid-column: 1 / -1; }
    .listings-page .listing-filter-chips button { min-height:40px; }
    .listings-page .catalog-voice { grid-template-columns:minmax(0,1fr); }
    .listings-page .catalog-voice__actions { width:100%; }
    .listings-page .catalog-voice__button { flex:1;min-height:48px; }
    .listings-page .listing-filter > input { height: 49px; }
    .listings-page .listing-filters__advanced-body { grid-template-columns: repeat(2,minmax(0,1fr)); padding: 15px; gap: 12px; }
    .listings-page .listing-filters__advanced-body > :is(.listing-filter, .listing-choice) { grid-column: 1 / -1; }
    .listings-page .listing-range-card { grid-column: 1 / -1; }
    .listings-page .listing-results { font-size: 12px; line-height: 1.9; }
  }
  @media (max-width: 360px) {
    .listings-page .listing-filters { padding: 13px; gap: 10px; }
    .listings-page .listing-filter > input { padding-inline: 9px; }
    .listings-page .listing-range-card { padding: 11px; }
    .listings-page .listing-range-card input { font-size: 11px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .listings-page *, .listings-page *::before, .listings-page *::after {
      animation: none !important;
      transition: none !important;
      scroll-behavior: auto !important;
    }
  }
`;function C({id:e,label:t,className:n=``,...r}){return(0,g.jsxs)(`div`,{className:`listing-choice ${n}`,children:[(0,g.jsx)(`label`,{htmlFor:e,children:t}),(0,g.jsx)(u,{id:e,label:t,...r})]})}function oe({onApply:e,resultCount:t}){let[n,r]=(0,h.useState)(null),[i,a]=(0,h.useState)(`idle`),[o,s]=(0,h.useState)(``),[c,l]=(0,h.useState)(!1),u=(0,h.useRef)(null),d=(0,h.useRef)(null),f=(0,h.useRef)([]),p=(0,h.useRef)(null);(0,h.useEffect)(()=>{let e=new AbortController;return fetch(`/ai/voice/status`,{signal:e.signal}).then(e=>e.ok?e.json():{enabled:!1}).then(e=>r(!!e.enabled)).catch(()=>r(!1)),()=>e.abort()},[]);let m=()=>{p.current&&window.clearTimeout(p.current),p.current=null,d.current?.getTracks().forEach(e=>e.stop()),d.current=null,u.current=null};(0,h.useEffect)(()=>()=>m(),[]);let _=async t=>{a(`processing`),l(!1),s(`در حال تبدیل صدا و ساخت فیلترها…`);try{let n=await fetch(`/ai/voice/catalog-filters`,{method:`POST`,headers:{"Content-Type":t.type.split(`;`)[0]||`audio/webm`},body:t}),r=await n.json();if(!n.ok)throw Error(r.message||`HTTP ${n.status}`);e(r.filters||{}),s(`درخواست «${r.transcript}» به فیلترهای کاتالوگ تبدیل شد.`)}catch(e){l(!0),s(e.message||`پردازش درخواست صوتی ناموفق بود.`)}finally{a(`idle`)}};return n===!1?(0,g.jsx)(`div`,{className:`catalog-voice`,children:(0,g.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,g.jsx)(`strong`,{children:`جستجوی صوتی`}),(0,g.jsx)(`p`,{children:`برای فعال‌شدن ورودی و خروجی صوتی، کلید سرور OpenAI را تنظیم کنید.`})]})}):(0,g.jsxs)(`div`,{className:`catalog-voice`,children:[(0,g.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,g.jsx)(`strong`,{children:`فیلتر با صدای شما`}),(0,g.jsx)(`p`,{children:`مثلاً بگویید: «آپارتمان‌های ونک و میرداماد، بالای ۷۰ امتیاز، شخصی و دارای پارکینگ».`})]}),(0,g.jsxs)(`div`,{className:`catalog-voice__actions`,children:[(0,g.jsxs)(`button`,{className:`catalog-voice__button${i===`recording`?` is-recording`:``}`,type:`button`,disabled:n!==!0||![`idle`,`recording`].includes(i),"aria-pressed":i===`recording`,onClick:i===`recording`?()=>{u.current?.state===`recording`&&u.current.stop()}:async()=>{if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder>`u`){l(!0),s(`مرورگر شما ضبط صدا را پشتیبانی نمی‌کند.`);return}try{let e=await navigator.mediaDevices.getUserMedia({audio:!0});d.current=e,f.current=[];let t=[`audio/webm;codecs=opus`,`audio/ogg;codecs=opus`,`audio/webm`].find(e=>MediaRecorder.isTypeSupported(e)),n=new MediaRecorder(e,t?{mimeType:t}:void 0);u.current=n,n.ondataavailable=e=>{e.data.size&&f.current.push(e.data)},n.onstop=()=>{let e=new Blob(f.current,{type:n.mimeType||`audio/webm`});m(),e.size&&_(e)},n.start(),a(`recording`),l(!1),s(`در حال ضبط؛ درخواست ملک را بگویید. ضبط حداکثر ۲۰ ثانیه است.`),p.current=window.setTimeout(()=>n.stop(),2e4)}catch(e){m(),l(!0),s(e.name===`NotAllowedError`?`برای استفاده از جستجوی صوتی، دسترسی میکروفن را فعال کنید.`:`شروع ضبط صدا ناموفق بود.`)}},children:[(0,g.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,g.jsx)(`rect`,{x:`9`,y:`2`,width:`6`,height:`12`,rx:`3`}),(0,g.jsx)(`path`,{d:`M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8`})]}),i===`recording`?`پایان ضبط`:i===`processing`?`در حال پردازش`:`گفتن فیلترها`]}),(0,g.jsxs)(`button`,{className:`catalog-voice__button`,type:`button`,disabled:n!==!0||i!==`idle`,onClick:async()=>{a(`speaking`),l(!1),s(`در حال ساخت صدای نتیجه با OpenAI…`);try{let e=await fetch(`/ai/voice/speech`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({text:`طبق فیلترهای فعلی، ${t} آگهی منطبق پیدا شده است.`})});if(!e.ok){let t=await e.json().catch(()=>({}));throw Error(t.message||`HTTP ${e.status}`)}let n=URL.createObjectURL(await e.blob()),r=new Audio(n);r.onended=()=>URL.revokeObjectURL(n),r.onerror=()=>URL.revokeObjectURL(n),await r.play(),s(`صدای پخش‌شده با هوش مصنوعی OpenAI تولید شده است.`)}catch(e){l(!0),s(e.message||`ساخت یا پخش صدا ناموفق بود.`)}finally{a(`idle`)}},children:[(0,g.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,g.jsx)(`path`,{d:`M11 5 6 9H2v6h4l5 4V5Z`}),(0,g.jsx)(`path`,{d:`M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12`})]}),`شنیدن نتیجه`]})]}),o&&(0,g.jsx)(`p`,{className:`catalog-voice__status`,role:c?`alert`:`status`,"data-error":c,children:o})]})}function w(){s();let e=new URLSearchParams(window.location.search),[t,r]=(0,h.useState)([]),[i,c]=(0,h.useState)(!0),[u,f]=(0,h.useState)(null),[m,_]=(0,h.useState)(e.get(`q`)||``),[v,y]=(0,h.useState)([...new Set(e.getAll(`district`).filter(e=>e&&e!==`all`))]),[b,x]=(0,h.useState)(e.get(`category`)||`all`),[w,T]=(0,h.useState)(e.get(`readiness`)||`all`),[E,se]=(0,h.useState)(e.get(`status`)||`active`),[D,ce]=(0,h.useState)(e.get(`advertiserType`)||`all`),[O,le]=(0,h.useState)(e.get(`scenario`)||`all`),[ue,de]=(0,h.useState)([]),[fe,pe]=(0,h.useState)(!1),[me,he]=(0,h.useState)(0),[k,ge]=(0,h.useState)({districts:[],categories:[],bounds:{}}),_e=(0,h.useMemo)(()=>[...new Set([...k.districts,...v])].map(e=>({value:e,label:e})),[k.districts,v]),ve=(0,h.useMemo)(()=>{let e=new Set(k.categories);return b!==`all`&&e.add(b),[{value:`all`,label:`همه دسته‌ها`},...Array.from(e,e=>({value:e,label:p(e)}))]},[k.categories,b]),ye=(0,h.useMemo)(()=>{let e=ue.map(e=>({value:e.scenarioId,label:e.name}));return O!==`all`&&!e.some(e=>e.value===O)&&e.push({value:O,label:`سناریوی انتخاب‌شده`}),[{value:`all`,label:`امتیاز اصلی بازار`},...e]},[ue,O]),[A,be]=(0,h.useState)(0),[j,M]=(0,h.useState)(e.get(`minPrice`)||``),[N,P]=(0,h.useState)(e.get(`maxPrice`)||``),[F,I]=(0,h.useState)(e.get(`minPricePerMeter`)||``),[L,R]=(0,h.useState)(e.get(`maxPricePerMeter`)||``),[z,xe]=(0,h.useState)(e.get(`minArea`)||``),[B,Se]=(0,h.useState)(e.get(`maxArea`)||``),[V,Ce]=(0,h.useState)(e.get(`minRooms`)||``),[H,we]=(0,h.useState)(e.get(`minYear`)||``),[U,Te]=(0,h.useState)(e.get(`minScore`)||``),[W,Ee]=(0,h.useState)(e.get(`maxScore`)||``),[G,De]=(0,h.useState)(e.get(`minConfidence`)||``),[K,Oe]=(0,h.useState)(e.get(`maxRisk`)||``),[q,J]=(0,h.useState)(e.get(`scoreBand`)||`all`),[Y,ke]=(0,h.useState)(e.getAll(`amenity`)),X=JSON.stringify([m,v,b,w,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,Y]),[Ae,je]=(0,h.useState)({page:0,filterKey:X}),Z=Ae.filterKey===X?Ae.page:0;(0,h.useEffect)(()=>{let e=new AbortController;c(!0),f(null);let t=setTimeout(()=>{let t=new URLSearchParams({limit:String(S),offset:String(Z*S)}),n=(e,n)=>{n&&n!==`all`&&t.set(e,n)};n(`q`,m.trim()),v.forEach(e=>t.append(`district`,e)),n(`category`,b),n(`readiness`,w),n(`status`,E),n(`advertiserType`,D),n(`minPrice`,j),n(`maxPrice`,N),n(`minPricePerMeter`,F),n(`maxPricePerMeter`,L),n(`minArea`,z),n(`maxArea`,B),n(`minRooms`,V),n(`minYear`,H),n(`minScore`,U),n(`maxScore`,W),n(`minConfidence`,G),n(`maxRisk`,K),n(`scoreBand`,q),Y.forEach(e=>t.append(`amenity`,e));let i=O===`all`?`/listings?${t}`:`/scoring-scenarios/${encodeURIComponent(O)}/scores?${t}`;fetch(i,{signal:e.signal,headers:{accept:`application/json`}}).then(async e=>{if(e.ok)return e.json();if(O!==`all`){let t=await e.json().catch(()=>({}));if(t.error===`scenario-not-found`)throw Error(`این سناریو در دسترس نیست. سناریوی دیگری انتخاب کنید.`);if(t.error===`scores-not-generated`)throw Error(`هنوز امتیاز پایه‌ای برای رتبه‌بندی فایل‌ها ثبت نشده است.`)}throw Error(`HTTP ${e.status}`)}).then(e=>{let t=Math.max(0,Math.ceil((e.total||0)/S)-1);if(Z>t){je({page:t,filterKey:X});return}r(e.listings||[]),be(e.total||0)}).catch(e=>{e.name!==`AbortError`&&f(e.message)}).finally(()=>{e.signal.aborted||c(!1)})},250);return()=>{clearTimeout(t),e.abort()}},[m,v,b,w,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,Y,Z,X]),(0,h.useEffect)(()=>{fetch(`/listing-facets`).then(e=>e.json()).then(ge).catch(()=>{})},[]),(0,h.useEffect)(()=>{let e=new AbortController;return fetch(`/scoring-scenarios`,{signal:e.signal,headers:{accept:`application/json`}}).then(async e=>{if(!e.ok)throw Error();let{scenarios:t}=await e.json();if(!Array.isArray(t))throw Error();de(t)}).catch(()=>{e.signal.aborted||pe(!0)}),()=>e.abort()},[me]);let Q=t,Me=d(Q.map(e=>e.token)),Ne=Math.ceil(A/S),Pe=e=>{je({page:e,filterKey:X}),document.getElementById(`catalog-results`)?.scrollIntoView({block:`start`})};(0,h.useEffect)(()=>{let e=new URLSearchParams;m&&e.set(`q`,m),v.forEach(t=>e.append(`district`,t)),b!==`all`&&e.set(`category`,b),w!==`all`&&e.set(`readiness`,w),D!==`all`&&e.set(`advertiserType`,D),O!==`all`&&e.set(`scenario`,O),E!==`active`&&e.set(`status`,E),[[`minPrice`,j],[`maxPrice`,N],[`minPricePerMeter`,F],[`maxPricePerMeter`,L],[`minArea`,z],[`maxArea`,B],[`minRooms`,V],[`minYear`,H],[`minScore`,U],[`maxScore`,W],[`minConfidence`,G],[`maxRisk`,K]].forEach(([t,n])=>{n&&e.set(t,n)}),Y.forEach(t=>e.append(`amenity`,t)),q!==`all`&&e.set(`scoreBand`,q),window.history.replaceState(null,``,`/catalog${e.size?`?${e}`:``}`)},[m,v,b,w,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,Y]);let Fe=()=>{_(``),y([]),x(`all`),T(`all`),se(`active`),ce(`all`),le(`all`),M(``),P(``),I(``),R(``),xe(``),Se(``),Ce(``),we(``),Te(``),Ee(``),De(``),Oe(``),J(`all`),ke([])},Ie=e=>ke(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e]),Le=e=>{let t=e=>Number.isFinite(e)?String(e):``;_(e.query||``),y(Array.isArray(e.districts)?e.districts:[]),x(e.category||`all`),T(e.readiness||`all`),se(e.status||`active`),ce(e.advertiserType||`all`),le(e.scenarioId||`all`),M(t(e.minPrice)),P(t(e.maxPrice)),I(t(e.minPricePerMeter)),R(t(e.maxPricePerMeter)),xe(t(e.minArea)),Se(t(e.maxArea)),Ce(t(e.minRooms)),we(t(e.minYear)),Te(t(e.minScore)),Ee(t(e.maxScore)),De(t(e.minConfidence)),Oe(t(e.maxRisk)),J(e.scoreBand||`all`),ke(Array.isArray(e.amenities)?e.amenities:[])},$=[w!==`all`,D!==`all`,!!j,!!N,!!F,!!L,!!z,!!B,!!V,!!H,!!U,!!W,!!G,!!K,q!==`all`].filter(Boolean).length+Y.length;return(0,g.jsxs)(`div`,{className:`listings-page`,dir:`rtl`,children:[(0,g.jsx)(`style`,{children:ae}),(0,g.jsx)(o,{active:`listings`}),(0,g.jsxs)(`main`,{className:`listings-main`,id:`main-content`,children:[(0,g.jsxs)(`header`,{className:`listings-hero`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsxs)(`span`,{className:`location-kicker`,children:[(0,g.jsx)(n,{name:`database`,size:17}),` فهرست داده‌های عمومی`]}),(0,g.jsx)(`h1`,{children:`آگهی‌های جمع‌آوری‌شده`}),(0,g.jsx)(`p`,{children:`جزئیات عمومی ملک‌ها، دسته‌بندی‌شده بر اساس مکان، نوع آگهی، وضعیت انتشار و آمادگی تحلیل.`})]}),(0,g.jsxs)(`div`,{className:`listing-total`,children:[(0,g.jsx)(`strong`,{children:a(A)}),(0,g.jsx)(`span`,{children:`آگهی منطبق`})]})]}),(0,g.jsxs)(`section`,{className:`listing-filters`,"aria-label":`فیلتر آگهی‌ها`,children:[(0,g.jsxs)(`div`,{className:`listing-filters__toolbar`,children:[(0,g.jsx)(`h2`,{children:`فیلتر آگهی‌ها`}),(0,g.jsx)(`button`,{className:`listing-reset`,type:`button`,onClick:Fe,children:`پاک‌کردن فیلترها`})]}),(0,g.jsx)(oe,{onApply:Le,resultCount:A}),(0,g.jsxs)(`label`,{className:`listing-filter listing-filter--search`,htmlFor:`listing-search`,children:[(0,g.jsx)(`span`,{children:`جستجو`}),(0,g.jsx)(`span`,{className:`listing-search__icon`,"aria-hidden":`true`,children:(0,g.jsxs)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,g.jsx)(`circle`,{cx:`10.8`,cy:`10.8`,r:`6.7`}),(0,g.jsx)(`path`,{d:`m16 16 4.2 4.2`})]})}),(0,g.jsx)(`input`,{id:`listing-search`,value:m,onChange:e=>_(e.target.value),placeholder:`عنوان، محله یا شناسه آگهی`})]}),(0,g.jsx)(C,{id:`district-filter`,label:`محله‌ها`,className:`listing-filter--district`,options:_e,value:v,onChange:y,multiple:!0,searchable:!0,placeholder:`همه محله‌ها`,searchPlaceholder:`جستجوی محله`}),(0,g.jsx)(C,{id:`category-filter`,label:`دسته`,value:b,onChange:x,options:ve}),(0,g.jsx)(C,{id:`lifecycle-filter`,label:`وضعیت انتشار`,value:E,onChange:se,options:te}),(0,g.jsx)(C,{id:`scenario-filter`,label:`سناریوی مرتب‌سازی`,value:O,onChange:le,options:ye,searchable:!0}),(0,g.jsx)(`p`,{className:`scenario-filter-note`,children:O===`all`?`فیلتر امتیاز بر اساس آخرین مدل فعال بازار اعمال می‌شود.`:`نتایج با امتیاز سناریوی انتخاب‌شده دوباره محاسبه و از بیشترین امتیاز مرتب می‌شوند.`}),fe&&(0,g.jsxs)(`div`,{className:`scenario-filter-note`,role:`alert`,children:[`دریافت فهرست سناریوها ناموفق بود.`,` `,(0,g.jsx)(`button`,{type:`button`,onClick:()=>{pe(!1),he(e=>e+1)},children:`تلاش دوباره`})]}),v.length>0&&(0,g.jsx)(`div`,{className:`listing-filter-chips`,"aria-label":`محله‌های انتخاب‌شده`,children:v.map(e=>(0,g.jsxs)(`button`,{type:`button`,onClick:()=>y(t=>t.filter(t=>t!==e)),children:[e,(0,g.jsx)(`span`,{"aria-hidden":`true`,children:`×`})]},e))}),(0,g.jsxs)(`details`,{className:`listing-filters__advanced`,defaultOpen:$>0,children:[(0,g.jsxs)(`summary`,{children:[(0,g.jsx)(`span`,{children:`فیلترهای بیشتر`}),$>0&&(0,g.jsx)(`span`,{className:`listing-filters__count`,children:a($)}),(0,g.jsx)(`span`,{className:`listing-filters__chevron`,"aria-hidden":`true`,children:(0,g.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,g.jsx)(`path`,{d:`m6 9 6 6 6-6`})})})]}),(0,g.jsxs)(`div`,{className:`listing-filters__advanced-body`,children:[(0,g.jsx)(C,{id:`readiness-filter`,label:`پوشش داده`,value:w,onChange:T,options:ne}),(0,g.jsx)(C,{id:`advertiser-filter`,label:`نوع آگهی‌دهنده`,value:D,onChange:ce,options:re}),(0,g.jsxs)(`div`,{className:`listing-range-card`,children:[(0,g.jsx)(`strong`,{children:O===`all`?`امتیاز اصلی بازار`:`امتیاز سناریوی انتخاب‌شده`}),(0,g.jsxs)(`label`,{children:[`از`,(0,g.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:U,onChange:e=>Te(e.target.value),placeholder:`۰`})]}),(0,g.jsxs)(`label`,{children:[`تا`,(0,g.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:W,onChange:e=>Ee(e.target.value),placeholder:`۱۰۰`})]})]}),(0,g.jsx)(C,{id:`score-band-filter`,label:`رده امتیاز`,value:q,onChange:J,options:ie}),(0,g.jsxs)(`label`,{className:`listing-filter`,children:[(0,g.jsx)(`span`,{children:`حداقل اطمینان`}),(0,g.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:G,onChange:e=>De(e.target.value),placeholder:`مثلاً ۶۰`})]}),(0,g.jsxs)(`label`,{className:`listing-filter`,children:[(0,g.jsx)(`span`,{children:`حداکثر ریسک`}),(0,g.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:K,onChange:e=>Oe(e.target.value),placeholder:`مثلاً ۳۰`})]}),(0,g.jsxs)(`div`,{className:`listing-range-card`,children:[(0,g.jsx)(`strong`,{children:`قیمت کل`}),(0,g.jsxs)(`label`,{children:[`از`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:j,onChange:e=>M(e.target.value),placeholder:`حداقل تومان`})]}),(0,g.jsxs)(`label`,{children:[`تا`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:N,onChange:e=>P(e.target.value),placeholder:`حداکثر تومان`})]})]}),(0,g.jsxs)(`div`,{className:`listing-range-card`,children:[(0,g.jsx)(`strong`,{children:`قیمت هر متر`}),(0,g.jsxs)(`label`,{children:[`از`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:F,onChange:e=>I(e.target.value),placeholder:`حداقل`})]}),(0,g.jsxs)(`label`,{children:[`تا`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:L,onChange:e=>R(e.target.value),placeholder:`حداکثر`})]})]}),(0,g.jsxs)(`div`,{className:`listing-range-card`,children:[(0,g.jsx)(`strong`,{children:`متراژ`}),(0,g.jsxs)(`label`,{children:[`از`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:z,onChange:e=>xe(e.target.value),placeholder:`حداقل متر`})]}),(0,g.jsxs)(`label`,{children:[`تا`,(0,g.jsx)(`input`,{inputMode:`numeric`,value:B,onChange:e=>Se(e.target.value),placeholder:`حداکثر متر`})]})]}),(0,g.jsxs)(`label`,{className:`listing-filter`,children:[(0,g.jsx)(`span`,{children:`حداقل اتاق`}),(0,g.jsx)(`input`,{inputMode:`numeric`,value:V,onChange:e=>Ce(e.target.value),placeholder:`مثلاً ۲`})]}),(0,g.jsxs)(`label`,{className:`listing-filter`,children:[(0,g.jsx)(`span`,{children:`حداقل سال ساخت`}),(0,g.jsx)(`input`,{inputMode:`numeric`,value:H,onChange:e=>we(e.target.value),placeholder:`مثلاً ۱۳۹۵`})]}),(0,g.jsxs)(`fieldset`,{className:`amenity-filter`,children:[(0,g.jsx)(`legend`,{children:`امکانات الزامی`}),[[`elevator`,`آسانسور`],[`parking`,`پارکینگ`],[`storage`,`انباری`],[`balcony`,`بالکن`]].map(([e,t])=>(0,g.jsx)(`button`,{type:`button`,"aria-pressed":Y.includes(e),className:Y.includes(e)?`is-active`:``,onClick:()=>Ie(e),children:t},e))]})]})]})]}),(0,g.jsx)(`div`,{id:`catalog-results`,className:`listing-results`,role:`status`,"aria-live":`polite`,children:i?`در حال دریافت نتایج`:u?`دریافت نتایج ناموفق بود`:A>0?`نمایش ${a(Z*S+1)} تا ${a(Z*S+Q.length)} از ${a(A)} آگهی منطبق`:`آگهی منطبقی پیدا نشد`}),i&&(0,g.jsx)(`div`,{className:`location-state`,children:`در حال بارگذاری آگهی‌ها…`}),u&&(0,g.jsxs)(`div`,{className:`location-state location-state--error`,children:[`بارگذاری ناموفق بود: `,u]}),!i&&!u&&(0,g.jsxs)(`section`,{className:`catalog-grid`,"aria-label":`نتایج آگهی‌ها`,children:[Q.map(e=>(0,g.jsx)(ee,{listing:e,assignments:Me},e.token)),!Q.length&&(0,g.jsxs)(`div`,{className:`catalog-empty`,children:[(0,g.jsx)(n,{name:`database`,size:32}),(0,g.jsx)(`h2`,{children:`آگهی منطبقی پیدا نشد`}),(0,g.jsx)(`p`,{children:`فیلترها را تغییر دهید یا پاک کنید.`}),(0,g.jsx)(`button`,{type:`button`,onClick:Fe,children:`نمایش آگهی‌های فعال`})]})]}),!u&&Ne>1&&(0,g.jsxs)(`nav`,{className:`catalog-pagination`,"aria-label":`صفحه‌بندی آگهی‌ها`,children:[(0,g.jsx)(`button`,{type:`button`,disabled:i||Z===0,onClick:()=>Pe(Z-1),children:`صفحه قبل`}),(0,g.jsxs)(`span`,{children:[`صفحه `,a(Z+1),` از `,a(Ne)]}),(0,g.jsx)(`button`,{type:`button`,disabled:i||Z+1>=Ne,onClick:()=>Pe(Z+1),children:`صفحه بعد`})]})]}),(0,g.jsx)(l,{})]})}export{w as default};