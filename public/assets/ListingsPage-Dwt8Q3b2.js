import{a as e,n as t,r as n}from"./index-BJfSK5ks.js";import{a as r,c as i,f as a,l as o,n as s,p as c,s as l,t as u}from"./shared-Bg15d7Fh.js";import{t as d}from"./DynamicSelect-7O7oyYIe.js";import{n as f,t as p}from"./ListingAssignment-FlluLt-A.js";import{n as m,r as h,t as g}from"./listingLabels-PK19Am7l.js";import{n as _,r as v,t as y}from"./scoreExplanation-7xJlm6i8.js";var b=e(),x=n(),ee={"scoring-ready":`آماده امتیازدهی`,"history-only":`فقط سابقه`},S={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`};function C({listing:e,href:t}){let n=e.images?.[0],[i,a]=(0,b.useState)([]),s=[n?.thumbnailUrl,n?.url].find(e=>e&&!i.includes(e)),c=e.lifecycle?.status||`unknown`,l=e.imageCount??e.images?.length??0;return(0,x.jsxs)(`div`,{className:`file-cover${s?` file-cover--photo`:``}`,children:[s&&(0,x.jsx)(`a`,{href:t,tabIndex:-1,"aria-label":`مشاهدهٔ ${e.title||`آگهی`}`,children:(0,x.jsx)(`img`,{src:s,alt:n.alt||``,loading:`lazy`,decoding:`async`,onError:()=>a(e=>[...e,s])})}),(0,x.jsxs)(`div`,{className:`file-cover__labels`,children:[(0,x.jsx)(`span`,{className:`file-status`,"data-status":c,children:v(e.listingEvidence)}),(0,x.jsxs)(`span`,{className:`file-photos`,children:[(0,x.jsx)(r,{name:`photo`,size:15}),l>0?`${o(l)} تصویر`:`بدون تصویر`]})]})]})}function w({listing:e}){let t=e.pricing||{},n=Number.isFinite(t.deposit)||Number.isFinite(t.rent)||/rent/.test(e.subcategory||``)?[[`ودیعه`,t.deposit],[`اجاره`,t.rent]]:[[`قیمت کل`,t.price],[`هر متر`,t.pricePerMeter]];return(0,x.jsx)(`dl`,{className:`file-prices`,children:n.map(([e,t])=>(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:e}),(0,x.jsx)(`dd`,{children:Number.isFinite(t)?i(t):`اعلام نشده`})]},e))})}function te({listing:e,assignments:t}){let n=`/listing/${encodeURIComponent(e.token)}`,i=e.property||{},s=[...new Set([e.neighborhood,e.district].filter(Boolean))].join(`، `),c=e.listingEvidence,l=e.scenarioScore||c?.score,u=e.scenarioScore?e.scenarioEvidence:c?.score,d=[`available`,`stale`].includes(u?.status)&&Number.isFinite(l?.recommendation),f=Object.entries(e.amenities||{}).filter(([,e])=>e===!0),m=[[`متراژ`,Number.isFinite(i.area)?`${o(i.area)} متر`:`—`],[`اتاق`,o(i.rooms)],[`طبقه`,o(i.floor)],[`ساخت`,a(i.constructionYear)]];return(0,x.jsxs)(`article`,{className:`catalog-card market-file`,children:[(0,x.jsx)(C,{listing:e,href:n}),(0,x.jsxs)(`div`,{className:`file-content`,children:[(0,x.jsxs)(`div`,{className:`file-heading`,children:[(0,x.jsxs)(`div`,{className:`file-heading__text`,children:[(0,x.jsxs)(`p`,{className:`file-location`,children:[(0,x.jsx)(r,{name:`location`,size:16}),s||`مکان نامشخص`]}),(0,x.jsx)(`h2`,{children:(0,x.jsx)(`a`,{href:n,children:e.title||`آگهی بدون عنوان`})})]}),d&&(0,x.jsxs)(`div`,{className:`file-score`,children:[(0,x.jsx)(`span`,{children:e.scenarioScore?.scenarioName||`امتیاز بازار`}),(0,x.jsx)(`strong`,{children:o(l.recommendation)}),(0,x.jsxs)(`small`,{children:[`اطمینان مدل `,o(u.confidence),`٪`]}),u.status===`stale`&&(0,x.jsx)(`small`,{children:`تحلیل قدیمی`}),Number.isFinite(l.rank)&&(0,x.jsxs)(`small`,{children:[`رتبهٔ `,o(l.rank)]})]})]}),(0,x.jsx)(w,{listing:e}),!d&&(0,x.jsx)(`p`,{className:`file-description`,children:u?.status===`insufficient-data`?`داده کافی برای امتیاز وجود ندارد`:u?.status===`not-scored`?`هنوز برای این فایل امتیازی تولید نشده`:`اطلاعات امتیاز در دسترس نیست`}),d&&(0,x.jsx)(`p`,{className:`file-description`,children:y(c?.score?.explanations?.[0])||`دلیل امتیاز و اطلاعات مقایسه در جزئیات فایل قابل مشاهده است.`}),(0,x.jsx)(_,{evidence:c,compact:!0}),(0,x.jsx)(`dl`,{className:`file-specs`,children:m.map(([e,t])=>(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:e}),(0,x.jsx)(`dd`,{children:t})]},e))}),e.description&&(0,x.jsx)(`p`,{className:`file-description`,children:e.description}),(0,x.jsxs)(`div`,{className:`file-tags`,"aria-label":`نوع و ویژگی‌های آگهی`,children:[e.propertyDetails?.propertyType&&(0,x.jsx)(`span`,{children:e.propertyDetails.propertyType}),(0,x.jsx)(`span`,{children:S[e.advertiserType]||`آگهی‌دهنده نامشخص`}),(0,x.jsx)(`span`,{children:ee[e.quality?.outcome]||`طبقه‌بندی‌نشده`}),f.slice(0,4).map(([e])=>(0,x.jsx)(`span`,{children:g[e]||e},e))]})]}),(0,x.jsxs)(`div`,{className:`file-actions`,children:[(0,x.jsx)(p,{token:e.token,assignments:t,removed:e.lifecycle?.status===`removed`}),(0,x.jsxs)(`a`,{className:`file-detail`,href:n,children:[`مشاهده جزئیات `,(0,x.jsx)(r,{name:`back`,size:17})]})]})]})}var T=40;function ne(e,t,n=0){let r=new AbortController,i,a=!1,o=Date.now()+n;function s(){clearTimeout(i),!(document.hidden||a||r.signal.aborted)&&(i=setTimeout(async()=>{a=!0;try{await e(r.signal)}finally{a=!1,o=Date.now()+t,s()}},Math.max(0,o-Date.now())))}return document.addEventListener(`visibilitychange`,s),s(),()=>{document.removeEventListener(`visibilitychange`,s),clearTimeout(i),r.abort()}}var re=[{value:`all`,label:`همه`},...Object.entries(h).map(([e,t])=>({value:e,label:t}))],ie=[{value:`all`,label:`همه وضعیت‌ها`},{value:`scoring-ready`,label:`آماده امتیازدهی`},{value:`history-only`,label:`فقط سابقه`}],ae=[{value:`all`,label:`همه آگهی‌دهندگان`},{value:`personal`,label:`فایل شخصی`},{value:`real-estate-business`,label:`مشاور املاک`},{value:`unknown`,label:`نامشخص`}],oe=[{value:`all`,label:`همه رده‌ها`},{value:`strong-value`,label:`ارزش قوی`},{value:`promising`,label:`امیدبخش`},{value:`fair`,label:`منصفانه`},{value:`weak-value`,label:`ضعیف`}],se=`
  .listings-page {
    --catalog-bg: ${l.bg};
    --catalog-surface: ${l.surface};
    --catalog-ink: ${l.text};
    --catalog-muted: ${l.textMuted};
    --catalog-border: ${l.borderMed};
    --catalog-primary: ${l.primary};
    --catalog-accent: ${l.secondary};
    min-width: 0;
    min-height: 100svh;
    background: ${l.bg};
    color: ${l.text};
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
    background: ${l.surface};
    border: 1px solid ${l.border};
    border-radius: 23px;
    box-shadow: ${l.shadow};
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
    background: ${l.primary};
  }
  .listings-page .listings-hero > div { min-width: 0; }
  .listings-page .location-kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border-radius: 999px;
    background: ${l.primaryBg};
    color: ${l.primary};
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
    color: ${l.text};
  }
  .listings-page .listings-hero p {
    max-width: 650px;
    margin: 0;
    color: ${l.textSec};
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
    background: ${l.raised};
    border: 1px solid ${l.border};
    border-radius: 18px;
    text-align: center;
  }
  .listings-page .listing-total strong {
    color: ${l.primary};
    font-size: clamp(29px, 3vw, 38px);
    line-height: 1.3;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-total span {
    color: ${l.textSec};
    font-size: 12px;
    font-weight: 650;
  }
  .listings-page .listing-filters {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: clamp(17px, 2.6vw, 28px);
    margin-bottom: 23px;
    border: 1px solid ${l.border};
    border-radius: 22px;
    background: ${l.surface};
    box-shadow: ${l.shadow};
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
    color: ${l.text};
  }
  .listings-page .listing-filters__toggle, .listings-page .listing-filters__show-results { display: none; }
  .listings-page .listing-filters__options { display: contents; }
  @media (min-width: 768px) {
    .listings-page .listing-filters__toolbar { grid-row: 1; }
    .listings-page .catalog-voice { grid-row: 2; }
  }
  .listings-page .listing-filters__toolbar .listing-reset {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 42px;
    padding: 9px 15px;
    background: ${l.surface};
    border: 1px solid ${l.borderLight};
    border-radius: 11px;
    color: ${l.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: background .18s ease, border-color .18s ease, color .18s ease;
  }
  .listings-page .listing-filters__toolbar .listing-reset:hover {
    background: ${l.primaryBg};
    border-color: ${l.primaryBg2};
    color: ${l.primary};
  }
  .listings-page :is(.listing-filter, .listing-choice) {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    color: ${l.textSec};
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
    color: ${l.text};
    background: ${l.surface};
    border: 1px solid ${l.borderLight};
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
    border-color: ${l.primary};
    box-shadow: 0 0 0 3px rgba(102,48,141,.095);
  }
  .listings-page .listing-filter--search { position: relative; }
  .listings-page .listing-filter--search input { padding-inline-start: 42px; }
  .listings-page .listing-search__icon {
    position: absolute;
    inset-inline-start: 14px;
    bottom: 15px;
    display: inline-flex;
    color: ${l.textMuted};
    pointer-events: none;
  }
  .listings-page .listing-filter-chips { grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7px; }
  .listings-page .listing-filter-chips button { display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 10px;border:1px solid ${l.primaryBg2};border-radius:999px;background:${l.primaryBg};color:${l.primary};cursor:pointer;font:inherit;font-size:11px;font-weight:750; }
  .listings-page .scenario-filter-note { grid-column:1/-1;margin:-4px 0 0;color:${l.textMuted};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice { grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px;border:1px solid ${l.primaryBg2};border-radius:14px;background:${l.primaryBg}; }
  .listings-page .catalog-voice__copy { min-width:0; }
  .listings-page .catalog-voice__copy strong { display:block;color:${l.text};font-size:13px; }
  .listings-page .catalog-voice__copy p { margin:4px 0 0;color:${l.textSec};font-size:11px;line-height:1.8;overflow-wrap:anywhere; }
  .listings-page .catalog-voice__actions { display:flex;align-items:center;gap:8px; }
  .listings-page .catalog-voice__button { display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:9px 13px;border:1px solid ${l.primaryBg2};border-radius:11px;background:${l.surface};color:${l.primary};cursor:pointer;font:inherit;font-size:12px;font-weight:800; }
  .listings-page .catalog-voice__button:disabled { cursor:not-allowed;opacity:.5; }
  .listings-page .catalog-voice__button.is-recording { border-color:${l.redBg2};background:${l.redBg};color:${l.red}; }
  .listings-page .catalog-voice__button svg { flex:none; }
  .listings-page .catalog-voice__status { grid-column:1/-1;margin:0;color:${l.textSec};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice__status[data-error="true"] { color:${l.red}; }
  .listings-page .listing-filters__advanced {
    grid-column: 1 / -1;
    min-width: 0;
    margin-top: 2px;
    border: 1px solid ${l.borderMed};
    background: ${l.surfaceLight};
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
    color: ${l.text};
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
    background: ${l.primaryBg};
    color: ${l.primary};
  }
  .listings-page .listing-filters__chevron {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    transition: transform .18s ease;
    color: ${l.textMuted};
  }
  .listings-page .listing-filters__advanced[open] .listing-filters__chevron {
    transform: rotate(180deg);
  }
  .listings-page .listing-filters__advanced-body {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 17px;
    padding: 21px;
    border-top: 1px solid ${l.border};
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
    background: ${l.surface};
    border: 1px solid ${l.border};
    border-radius: 14px;
  }
  .listings-page .listing-range-card > strong {
    grid-column: 1/-1;
    color: ${l.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .listing-range-card > label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 7px;
    color: ${l.textMuted};
    font-size: 11px;
    font-weight: 700;
  }
  .listings-page .listing-range-card input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 45px;
    padding: 9px 10px;
    background: ${l.surface};
    border: 1px solid ${l.borderLight};
    border-radius: 10px;
    color: ${l.text};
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
    border-top: 1px solid ${l.border};
    min-width: 0;
  }
  .listings-page .amenity-filter legend {
    padding: 0 0 11px;
    color: ${l.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .amenity-filter button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 43px;
    padding: 9px 16px;
    background: ${l.surface};
    border: 1px solid ${l.borderLight};
    border-radius: 11px;
    color: ${l.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: border-color .18s ease, background .18s ease, color .18s ease;
  }
  .listings-page .amenity-filter button:hover { border-color: ${l.primary}; color: ${l.primary}; }
  .listings-page .amenity-filter button.is-active {
    background: ${l.primaryBg};
    border-color: ${l.primaryBg2};
    color: ${l.primary};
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
    color: ${l.textSec};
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
    border: 1px solid ${l.borderMed};
    border-radius: 8px;
    background: ${l.surface};
    color: ${l.text};
    cursor: pointer;
  }
  .listings-page .catalog-pagination button:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
  .listings-page .catalog-pagination span {
    color: ${l.textMuted};
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-results::before {
    content: '';
    display: inline-block;
    height: 8px;
    width: 8px;
    border-radius: 50%;
    background: ${l.secondary};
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
    border: 1px solid ${l.border};
    border-radius: 19px;
    background: ${l.surface};
    color: ${l.textSec};
    text-align: center;
    font-size: 14px;
    font-weight: 650;
  }
  .listings-page .location-state:not(.location-state--error)::before {
    content: '';
    width: 20px;
    height: 20px;
    border: 2px solid ${l.primaryBg2};
    border-top-color: ${l.primary};
    border-radius: 50%;
    animation: owjCatalogSpin 750ms linear infinite;
    flex: none;
  }
  .listings-page .location-state--error {
    min-height: 120px;
    border-color: ${l.redBg2};
    background: ${l.redBg};
    color: ${l.red};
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
    background: ${l.surface};
    border: 1px solid ${l.border};
    border-radius: 20px;
    color: ${l.textSec};
    text-align: center;
  }
  .listings-page .catalog-empty svg { color: ${l.textMuted}; }
  .listings-page .catalog-empty h2 {
    margin: 0;
    color: ${l.text};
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
    background: ${l.primary};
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
  @media (max-width: 767px) {
    .listings-page .listings-main { padding: 16px 14px 54px; }
    .listings-page .listings-hero {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      padding: 4px 0 12px;
      border: 0;
      margin-bottom: 0;
      border-radius: 0;
      box-shadow: none;
      background: transparent;
    }
    .listings-page .listings-hero::before,
    .listings-page .listings-hero :is(.location-kicker, p) { display: none; }
    .listings-page .listings-hero h1 { margin: 0; font-size: clamp(1.1rem, 4.8vw, 1.45rem); }
    .listings-page .listing-total {
      flex-direction: row;
      gap: 4px;
      min-width: 0;
      min-height: 0;
      padding: 4px 8px;
      border-radius: 8px;
    }
    .listings-page .listing-total strong { font-size: 1rem; }
    .listings-page .listing-filters {
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 12px;
      padding: 16px;
      border-radius: 18px;
      margin-bottom: 14px;
    }
    .listings-page .listing-filters__toolbar { gap: 8px; padding: 0; }
    .listings-page .listing-filters__toolbar h2 { display: none; }
    .listings-page .listing-filters__toggle, .listings-page .listing-filters__show-results {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 6px 12px;
      border: 1px solid ${l.primaryBg2};
      border-radius: 10px;
      font: inherit;
      font-size: .875rem;
      font-weight: 700;
      color: ${l.primary};
      background: ${l.primaryBg};
      cursor: pointer;
    }
    .listings-page .listing-filters__show-results { grid-column: 1 / -1; }
    .listings-page .listing-filters__toggle-count { font-size: .75rem; }
    .listings-page .listing-filters__options[data-expanded="false"] > :not([role="alert"]) { display: none; }
    .listings-page .listing-filters__toolbar .listing-reset[data-idle="true"] { display: none; }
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
    .listings-page .listing-filter:not(.listing-filter--search) > input { padding-inline: 9px; }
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
`;function E({id:e,label:t,className:n=``,...r}){return(0,x.jsxs)(`div`,{className:`listing-choice ${n}`,children:[(0,x.jsx)(`label`,{htmlFor:e,children:t}),(0,x.jsx)(d,{id:e,label:t,...r})]})}function ce({onApply:e,resultCount:t}){let[n,r]=(0,b.useState)(null),[i,a]=(0,b.useState)(`idle`),[o,s]=(0,b.useState)(``),[c,l]=(0,b.useState)(!1),u=(0,b.useRef)(null),d=(0,b.useRef)(null),f=(0,b.useRef)([]),p=(0,b.useRef)(null);(0,b.useEffect)(()=>{let e=new AbortController;return fetch(`/ai/voice/status`,{signal:e.signal}).then(e=>e.ok?e.json():{enabled:!1}).then(e=>r(!!e.enabled)).catch(()=>r(!1)),()=>e.abort()},[]);let m=()=>{p.current&&window.clearTimeout(p.current),p.current=null,d.current?.getTracks().forEach(e=>e.stop()),d.current=null,u.current=null};(0,b.useEffect)(()=>()=>m(),[]);let h=async t=>{a(`processing`),l(!1),s(`در حال تبدیل صدا و ساخت فیلترها…`);try{let n=await fetch(`/ai/voice/catalog-filters`,{method:`POST`,headers:{"Content-Type":t.type.split(`;`)[0]||`audio/webm`},body:t}),r=await n.json();if(!n.ok)throw Error(r.message||`HTTP ${n.status}`);e(r.filters||{}),s(`درخواست «${r.transcript}» به فیلترهای کاتالوگ تبدیل شد.`)}catch(e){l(!0),s(e.message||`پردازش درخواست صوتی ناموفق بود.`)}finally{a(`idle`)}};return n===!1?(0,x.jsx)(`div`,{className:`catalog-voice`,children:(0,x.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,x.jsx)(`strong`,{children:`جستجوی صوتی`}),(0,x.jsx)(`p`,{children:`برای فعال‌شدن ورودی و خروجی صوتی، کلید سرور OpenAI را تنظیم کنید.`})]})}):(0,x.jsxs)(`div`,{className:`catalog-voice`,children:[(0,x.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,x.jsx)(`strong`,{children:`فیلتر با صدای شما`}),(0,x.jsx)(`p`,{children:`مثلاً بگویید: «آپارتمان‌های ونک و میرداماد، بالای ۷۰ امتیاز، شخصی و دارای پارکینگ».`})]}),(0,x.jsxs)(`div`,{className:`catalog-voice__actions`,children:[(0,x.jsxs)(`button`,{className:`catalog-voice__button${i===`recording`?` is-recording`:``}`,type:`button`,disabled:n!==!0||![`idle`,`recording`].includes(i),"aria-pressed":i===`recording`,onClick:i===`recording`?()=>{u.current?.state===`recording`&&u.current.stop()}:async()=>{if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder>`u`){l(!0),s(`مرورگر شما ضبط صدا را پشتیبانی نمی‌کند.`);return}try{let e=await navigator.mediaDevices.getUserMedia({audio:!0});d.current=e,f.current=[];let t=[`audio/webm;codecs=opus`,`audio/ogg;codecs=opus`,`audio/webm`].find(e=>MediaRecorder.isTypeSupported(e)),n=new MediaRecorder(e,t?{mimeType:t}:void 0);u.current=n,n.ondataavailable=e=>{e.data.size&&f.current.push(e.data)},n.onstop=()=>{let e=new Blob(f.current,{type:n.mimeType||`audio/webm`});m(),e.size&&h(e)},n.start(),a(`recording`),l(!1),s(`در حال ضبط؛ درخواست ملک را بگویید. ضبط حداکثر ۲۰ ثانیه است.`),p.current=window.setTimeout(()=>n.stop(),2e4)}catch(e){m(),l(!0),s(e.name===`NotAllowedError`?`برای استفاده از جستجوی صوتی، دسترسی میکروفن را فعال کنید.`:`شروع ضبط صدا ناموفق بود.`)}},children:[(0,x.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,x.jsx)(`rect`,{x:`9`,y:`2`,width:`6`,height:`12`,rx:`3`}),(0,x.jsx)(`path`,{d:`M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8`})]}),i===`recording`?`پایان ضبط`:i===`processing`?`در حال پردازش`:`گفتن فیلترها`]}),(0,x.jsxs)(`button`,{className:`catalog-voice__button`,type:`button`,disabled:n!==!0||i!==`idle`,onClick:async()=>{a(`speaking`),l(!1),s(`در حال ساخت صدای نتیجه با OpenAI…`);try{let e=await fetch(`/ai/voice/speech`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({text:`طبق فیلترهای فعلی، ${t} آگهی منطبق پیدا شده است.`})});if(!e.ok){let t=await e.json().catch(()=>({}));throw Error(t.message||`HTTP ${e.status}`)}let n=URL.createObjectURL(await e.blob()),r=new Audio(n);r.onended=()=>URL.revokeObjectURL(n),r.onerror=()=>URL.revokeObjectURL(n),await r.play(),s(`صدای پخش‌شده با هوش مصنوعی OpenAI تولید شده است.`)}catch(e){l(!0),s(e.message||`ساخت یا پخش صدا ناموفق بود.`)}finally{a(`idle`)}},children:[(0,x.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,x.jsx)(`path`,{d:`M11 5 6 9H2v6h4l5 4V5Z`}),(0,x.jsx)(`path`,{d:`M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12`})]}),`شنیدن نتیجه`]})]}),o&&(0,x.jsx)(`p`,{className:`catalog-voice__status`,role:c?`alert`:`status`,"data-error":c,children:o})]})}function D(){let{catalogOnly:e}=t();c();let n=new URLSearchParams(window.location.search),[i,a]=(0,b.useState)([]),[l,d]=(0,b.useState)(!0),[p,h]=(0,b.useState)(null),[g,_]=(0,b.useState)(n.get(`q`)||``),[v,y]=(0,b.useState)(!1),ee=(0,b.useRef)(null),[S,C]=(0,b.useState)([...new Set(n.getAll(`district`).filter(e=>e&&e!==`all`))]),[w,D]=(0,b.useState)(n.get(`category`)||`all`),[O,le]=(0,b.useState)(n.get(`readiness`)||`all`),[k,ue]=(0,b.useState)(n.get(`status`)||`active`),[A,j]=(0,b.useState)(n.get(`advertiserType`)||`all`),[M,de]=(0,b.useState)(e?`all`:n.get(`scenario`)||`all`),[fe,pe]=(0,b.useState)([]),[me,he]=(0,b.useState)(!1),[ge,_e]=(0,b.useState)(0),[N,ve]=(0,b.useState)({districts:[],categories:[],bounds:{}}),ye=(0,b.useMemo)(()=>[...new Set([...N.districts,...S])].map(e=>({value:e,label:e})),[N.districts,S]),be=(0,b.useMemo)(()=>{let e=new Set(N.categories);return w!==`all`&&e.add(w),[{value:`all`,label:`همه دسته‌ها`},...Array.from(e,e=>({value:e,label:m(e)}))]},[N.categories,w]),xe=(0,b.useMemo)(()=>{let e=fe.map(e=>({value:e.scenarioId,label:e.name}));return M!==`all`&&!e.some(e=>e.value===M)&&e.push({value:M,label:`سناریوی انتخاب‌شده`}),[{value:`all`,label:`امتیاز اصلی بازار`},...e]},[fe,M]),[P,Se]=(0,b.useState)(0),[F,Ce]=(0,b.useState)(n.get(`minPrice`)||``),[I,we]=(0,b.useState)(n.get(`maxPrice`)||``),[L,Te]=(0,b.useState)(n.get(`minPricePerMeter`)||``),[R,Ee]=(0,b.useState)(n.get(`maxPricePerMeter`)||``),[z,B]=(0,b.useState)(n.get(`minArea`)||``),[V,De]=(0,b.useState)(n.get(`maxArea`)||``),[H,Oe]=(0,b.useState)(n.get(`minRooms`)||``),[U,ke]=(0,b.useState)(n.get(`minYear`)||``),[W,Ae]=(0,b.useState)(n.get(`minScore`)||``),[G,je]=(0,b.useState)(n.get(`maxScore`)||``),[K,Me]=(0,b.useState)(n.get(`minConfidence`)||``),[q,Ne]=(0,b.useState)(n.get(`maxRisk`)||``),[J,Pe]=(0,b.useState)(n.get(`scoreBand`)||`all`),[Y,Fe]=(0,b.useState)(n.getAll(`amenity`)),X=JSON.stringify([g,S,w,O,k,A,M,F,I,L,R,z,V,H,U,W,G,K,q,J,Y]),[Ie,Le]=(0,b.useState)({page:0,filterKey:X}),Z=Ie.filterKey===X?Ie.page:0;(0,b.useEffect)(()=>{d(!0),h(null);let e=!1;return ne(async t=>{let n=new URLSearchParams({limit:String(T),offset:String(Z*T)}),r=(e,t)=>{t&&t!==`all`&&n.set(e,t)};r(`q`,g.trim()),S.forEach(e=>n.append(`district`,e)),r(`category`,w),r(`readiness`,O),r(`status`,k),r(`advertiserType`,A),r(`minPrice`,F),r(`maxPrice`,I),r(`minPricePerMeter`,L),r(`maxPricePerMeter`,R),r(`minArea`,z),r(`maxArea`,V),r(`minRooms`,H),r(`minYear`,U),r(`minScore`,W),r(`maxScore`,G),r(`minConfidence`,K),r(`maxRisk`,q),r(`scoreBand`,J),Y.forEach(e=>n.append(`amenity`,e));let i=M===`all`?`/listings?${n}`:`/scoring-scenarios/${encodeURIComponent(M)}/scores?${n}`;await fetch(i,{signal:t,cache:`no-store`,headers:{accept:`application/json`}}).then(async e=>{if(e.ok)return e.json();if(M!==`all`&&e.status<500){let t={"scenario-not-found":`این سناریو در دسترس نیست. سناریوی دیگری انتخاب کنید.`,"scores-not-generated":`هنوز امتیاز پایه‌ای برای رتبه‌بندی فایل‌ها ثبت نشده است.`}[(await e.json().catch(()=>({}))).error];if(t)throw Object.assign(Error(t),{status:e.status})}throw Object.assign(Error(`HTTP ${e.status}`),{status:e.status})}).then(n=>{if(t.aborted)return;h(null);let r=Math.max(0,Math.ceil((n.total||0)/T)-1);if(Z>r){Le({page:r,filterKey:X});return}a(n.listings||[]),Se(n.total||0),e=!0}).catch(n=>{t.aborted||(n.status>=400&&n.status<500&&![408,429].includes(n.status)&&(e=!1),h({message:n.message,showPrevious:e}))}).finally(()=>{t.aborted||d(!1)})},6e4,250)},[g,S,w,O,k,A,M,F,I,L,R,z,V,H,U,W,G,K,q,J,Y,Z,X]),(0,b.useEffect)(()=>ne(async e=>{try{let t=await fetch(`/listing-facets`,{signal:e,cache:`no-store`});if(t.ok){let n=await t.json();e.aborted||ve(n)}}catch{}},3e5),[]),(0,b.useEffect)(()=>{if(e)return;let t=new AbortController;return fetch(`/scoring-scenarios`,{signal:t.signal,headers:{accept:`application/json`}}).then(async e=>{if(!e.ok)throw Error();let{scenarios:t}=await e.json();if(!Array.isArray(t))throw Error();pe(t)}).catch(()=>{t.signal.aborted||he(!0)}),()=>t.abort()},[e,ge]);let Q=i,Re=f(Q.map(e=>e.token)),ze=Math.ceil(P/T),Be=e=>{Le({page:e,filterKey:X}),document.getElementById(`catalog-results`)?.scrollIntoView({block:`start`})};(0,b.useEffect)(()=>{let e=new URLSearchParams;g&&e.set(`q`,g),S.forEach(t=>e.append(`district`,t)),w!==`all`&&e.set(`category`,w),O!==`all`&&e.set(`readiness`,O),A!==`all`&&e.set(`advertiserType`,A),M!==`all`&&e.set(`scenario`,M),k!==`active`&&e.set(`status`,k),[[`minPrice`,F],[`maxPrice`,I],[`minPricePerMeter`,L],[`maxPricePerMeter`,R],[`minArea`,z],[`maxArea`,V],[`minRooms`,H],[`minYear`,U],[`minScore`,W],[`maxScore`,G],[`minConfidence`,K],[`maxRisk`,q]].forEach(([t,n])=>{n&&e.set(t,n)}),Y.forEach(t=>e.append(`amenity`,t)),J!==`all`&&e.set(`scoreBand`,J),window.history.replaceState(null,``,`/catalog${e.size?`?${e}`:``}`)},[g,S,w,O,k,A,M,F,I,L,R,z,V,H,U,W,G,K,q,J,Y]);let Ve=()=>{_(``),C([]),D(`all`),le(`all`),ue(`active`),j(`all`),de(`all`),Ce(``),we(``),Te(``),Ee(``),B(``),De(``),Oe(``),ke(``),Ae(``),je(``),Me(``),Ne(``),Pe(`all`),Fe([])},He=e=>Fe(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e]),Ue=e=>{let t=e=>Number.isFinite(e)?String(e):``;_(e.query||``),C(Array.isArray(e.districts)?e.districts:[]),D(e.category||`all`),le(e.readiness||`all`),ue(e.status||`active`),j(e.advertiserType||`all`),de(e.scenarioId||`all`),Ce(t(e.minPrice)),we(t(e.maxPrice)),Te(t(e.minPricePerMeter)),Ee(t(e.maxPricePerMeter)),B(t(e.minArea)),De(t(e.maxArea)),Oe(t(e.minRooms)),ke(t(e.minYear)),Ae(t(e.minScore)),je(t(e.maxScore)),Me(t(e.minConfidence)),Ne(t(e.maxRisk)),Pe(e.scoreBand||`all`),Fe(Array.isArray(e.amenities)?e.amenities:[])},$=[O!==`all`,A!==`all`,!!F,!!I,!!L,!!R,!!z,!!V,!!H,!!U,!!W,!!G,!!K,!!q,J!==`all`].filter(Boolean).length+Y.length,We=$+S.length+Number(w!==`all`)+Number(k!==`active`)+Number(M!==`all`);return(0,x.jsxs)(`div`,{className:`listings-page`,dir:`rtl`,children:[(0,x.jsx)(`style`,{children:se}),(0,x.jsx)(s,{active:`listings`}),(0,x.jsxs)(`main`,{className:`listings-main`,id:`main-content`,tabIndex:-1,children:[(0,x.jsxs)(`header`,{className:`listings-hero`,children:[(0,x.jsxs)(`div`,{children:[(0,x.jsxs)(`span`,{className:`location-kicker`,children:[(0,x.jsx)(r,{name:`database`,size:17}),` فهرست داده‌های عمومی`]}),(0,x.jsx)(`h1`,{children:`آگهی‌های جمع‌آوری‌شده`}),(0,x.jsx)(`p`,{children:`جزئیات عمومی ملک‌ها، دسته‌بندی‌شده بر اساس مکان، نوع آگهی، وضعیت انتشار و آمادگی تحلیل.`})]}),(0,x.jsxs)(`div`,{className:`listing-total`,children:[(0,x.jsx)(`strong`,{children:o(P)}),(0,x.jsx)(`span`,{children:`آگهی منطبق`})]})]}),(0,x.jsxs)(`section`,{className:`listing-filters`,"aria-label":`فیلتر آگهی‌ها`,children:[(0,x.jsxs)(`div`,{className:`listing-filters__toolbar`,children:[(0,x.jsx)(`h2`,{children:`فیلتر آگهی‌ها`}),(0,x.jsxs)(`button`,{type:`button`,className:`listing-filters__toggle`,ref:ee,"aria-expanded":v,"aria-controls":`catalog-filter-options`,onClick:()=>y(e=>!e),children:[(0,x.jsx)(r,{name:`sliders`,size:17}),v?`بستن فیلترها`:`فیلترها`,We>0&&(0,x.jsxs)(`span`,{className:`listing-filters__toggle-count`,children:[`(`,o(We),` فعال)`]})]}),(0,x.jsx)(`button`,{className:`listing-reset`,type:`button`,"data-idle":!We&&!g,onClick:Ve,children:`پاک‌کردن فیلترها`})]}),(0,x.jsxs)(`label`,{className:`listing-filter listing-filter--search`,htmlFor:`listing-search`,children:[(0,x.jsx)(`span`,{children:`جستجو`}),(0,x.jsx)(`span`,{className:`listing-search__icon`,"aria-hidden":`true`,children:(0,x.jsxs)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,x.jsx)(`circle`,{cx:`10.8`,cy:`10.8`,r:`6.7`}),(0,x.jsx)(`path`,{d:`m16 16 4.2 4.2`})]})}),(0,x.jsx)(`input`,{id:`listing-search`,value:g,onChange:e=>_(e.target.value),placeholder:`عنوان، محله یا شناسه آگهی`})]}),(0,x.jsxs)(`div`,{id:`catalog-filter-options`,className:`listing-filters__options`,"data-expanded":v,children:[!e&&(0,x.jsx)(ce,{onApply:Ue,resultCount:P}),(0,x.jsx)(E,{id:`district-filter`,label:`محله‌ها`,className:`listing-filter--district`,options:ye,value:S,onChange:C,multiple:!0,searchable:!0,placeholder:`همه محله‌ها`,searchPlaceholder:`جستجوی محله`}),(0,x.jsx)(E,{id:`category-filter`,label:`دسته`,value:w,onChange:D,options:be}),(0,x.jsx)(E,{id:`lifecycle-filter`,label:`وضعیت انتشار`,value:k,onChange:ue,options:re}),!e&&(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(E,{id:`scenario-filter`,label:`سناریوی مرتب‌سازی`,value:M,onChange:de,options:xe,searchable:!0}),(0,x.jsx)(`p`,{className:`scenario-filter-note`,children:M===`all`?`فیلتر امتیاز بر اساس آخرین مدل فعال بازار اعمال می‌شود.`:`نتایج با امتیاز سناریوی انتخاب‌شده دوباره محاسبه و از بیشترین امتیاز مرتب می‌شوند.`}),me&&(0,x.jsxs)(`div`,{className:`scenario-filter-note`,role:`alert`,children:[`دریافت فهرست سناریوها ناموفق بود.`,` `,(0,x.jsx)(`button`,{type:`button`,onClick:()=>{he(!1),_e(e=>e+1)},children:`تلاش دوباره`})]})]}),S.length>0&&(0,x.jsx)(`div`,{className:`listing-filter-chips`,"aria-label":`محله‌های انتخاب‌شده`,children:S.map(e=>(0,x.jsxs)(`button`,{type:`button`,onClick:()=>C(t=>t.filter(t=>t!==e)),children:[e,(0,x.jsx)(`span`,{"aria-hidden":`true`,children:`×`})]},e))}),(0,x.jsxs)(`details`,{className:`listing-filters__advanced`,defaultOpen:$>0,children:[(0,x.jsxs)(`summary`,{children:[(0,x.jsx)(`span`,{children:`فیلترهای بیشتر`}),$>0&&(0,x.jsx)(`span`,{className:`listing-filters__count`,children:o($)}),(0,x.jsx)(`span`,{className:`listing-filters__chevron`,"aria-hidden":`true`,children:(0,x.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,x.jsx)(`path`,{d:`m6 9 6 6 6-6`})})})]}),(0,x.jsxs)(`div`,{className:`listing-filters__advanced-body`,children:[(0,x.jsx)(E,{id:`readiness-filter`,label:`پوشش داده`,value:O,onChange:le,options:ie}),(0,x.jsx)(E,{id:`advertiser-filter`,label:`نوع آگهی‌دهنده`,value:A,onChange:j,options:ae}),(0,x.jsxs)(`div`,{className:`listing-range-card`,children:[(0,x.jsx)(`strong`,{children:M===`all`?`امتیاز اصلی بازار`:`امتیاز سناریوی انتخاب‌شده`}),(0,x.jsxs)(`label`,{children:[`از`,(0,x.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:W,onChange:e=>Ae(e.target.value),placeholder:`۰`})]}),(0,x.jsxs)(`label`,{children:[`تا`,(0,x.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:G,onChange:e=>je(e.target.value),placeholder:`۱۰۰`})]})]}),(0,x.jsx)(E,{id:`score-band-filter`,label:`رده امتیاز`,value:J,onChange:Pe,options:oe}),(0,x.jsxs)(`label`,{className:`listing-filter`,children:[(0,x.jsx)(`span`,{children:`حداقل اطمینان`}),(0,x.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:K,onChange:e=>Me(e.target.value),placeholder:`مثلاً ۶۰`})]}),(0,x.jsxs)(`label`,{className:`listing-filter`,children:[(0,x.jsx)(`span`,{children:`حداکثر ریسک`}),(0,x.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:q,onChange:e=>Ne(e.target.value),placeholder:`مثلاً ۳۰`})]}),(0,x.jsxs)(`div`,{className:`listing-range-card`,children:[(0,x.jsx)(`strong`,{children:`قیمت کل`}),(0,x.jsxs)(`label`,{children:[`از`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:F,onChange:e=>Ce(e.target.value),placeholder:`حداقل تومان`})]}),(0,x.jsxs)(`label`,{children:[`تا`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:I,onChange:e=>we(e.target.value),placeholder:`حداکثر تومان`})]})]}),(0,x.jsxs)(`div`,{className:`listing-range-card`,children:[(0,x.jsx)(`strong`,{children:`قیمت هر متر`}),(0,x.jsxs)(`label`,{children:[`از`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:L,onChange:e=>Te(e.target.value),placeholder:`حداقل`})]}),(0,x.jsxs)(`label`,{children:[`تا`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:R,onChange:e=>Ee(e.target.value),placeholder:`حداکثر`})]})]}),(0,x.jsxs)(`div`,{className:`listing-range-card`,children:[(0,x.jsx)(`strong`,{children:`متراژ`}),(0,x.jsxs)(`label`,{children:[`از`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:z,onChange:e=>B(e.target.value),placeholder:`حداقل متر`})]}),(0,x.jsxs)(`label`,{children:[`تا`,(0,x.jsx)(`input`,{inputMode:`numeric`,value:V,onChange:e=>De(e.target.value),placeholder:`حداکثر متر`})]})]}),(0,x.jsxs)(`label`,{className:`listing-filter`,children:[(0,x.jsx)(`span`,{children:`حداقل اتاق`}),(0,x.jsx)(`input`,{inputMode:`numeric`,value:H,onChange:e=>Oe(e.target.value),placeholder:`مثلاً ۲`})]}),(0,x.jsxs)(`label`,{className:`listing-filter`,children:[(0,x.jsx)(`span`,{children:`حداقل سال ساخت`}),(0,x.jsx)(`input`,{inputMode:`numeric`,value:U,onChange:e=>ke(e.target.value),placeholder:`مثلاً ۱۳۹۵`})]}),(0,x.jsxs)(`fieldset`,{className:`amenity-filter`,children:[(0,x.jsx)(`legend`,{children:`امکانات الزامی`}),[[`elevator`,`آسانسور`],[`parking`,`پارکینگ`],[`storage`,`انباری`],[`balcony`,`بالکن`]].map(([e,t])=>(0,x.jsx)(`button`,{type:`button`,"aria-pressed":Y.includes(e),className:Y.includes(e)?`is-active`:``,onClick:()=>He(e),children:t},e))]})]})]}),(0,x.jsx)(`button`,{type:`button`,className:`listing-filters__show-results`,onClick:()=>{y(!1),ee.current?.focus()},children:`دیدن نتایج`})]})]}),(0,x.jsx)(`div`,{id:`catalog-results`,className:`listing-results`,role:`status`,"aria-live":`polite`,children:l?`در حال دریافت نتایج`:p&&!p.showPrevious?`دریافت نتایج ناموفق بود`:P>0?`نمایش ${o(Z*T+1)} تا ${o(Z*T+Q.length)} از ${o(P)} آگهی منطبق`:`آگهی منطبقی پیدا نشد`}),l&&(0,x.jsx)(`div`,{className:`location-state`,children:`در حال بارگذاری آگهی‌ها…`}),p&&(0,x.jsx)(`div`,{className:`location-state location-state--error`,children:p.showPrevious?`به‌روزرسانی انجام نشد. آخرین نتیجه نمایش داده می‌شود و به‌روزرسانی دوباره انجام خواهد شد.`:`بارگذاری ناموفق بود: ${p.message}`}),!l&&(!p||p.showPrevious)&&(0,x.jsxs)(`section`,{className:`catalog-grid`,"aria-label":`نتایج آگهی‌ها`,children:[Q.map(e=>(0,x.jsx)(te,{listing:e,assignments:Re},e.token)),!Q.length&&(0,x.jsxs)(`div`,{className:`catalog-empty`,children:[(0,x.jsx)(r,{name:`database`,size:32}),(0,x.jsx)(`h2`,{children:`آگهی منطبقی پیدا نشد`}),(0,x.jsx)(`p`,{children:`فیلترها را تغییر دهید یا پاک کنید.`}),(0,x.jsx)(`button`,{type:`button`,onClick:Ve,children:`نمایش آگهی‌های فعال`})]})]}),(!p||p.showPrevious)&&ze>1&&(0,x.jsxs)(`nav`,{className:`catalog-pagination`,"aria-label":`صفحه‌بندی آگهی‌ها`,children:[(0,x.jsx)(`button`,{type:`button`,disabled:l||Z===0,onClick:()=>Be(Z-1),children:`صفحه قبل`}),(0,x.jsxs)(`span`,{children:[`صفحه `,o(Z+1),` از `,o(ze)]}),(0,x.jsx)(`button`,{type:`button`,disabled:l||Z+1>=ze,onClick:()=>Be(Z+1),children:`صفحه بعد`})]})]}),(0,x.jsx)(u,{})]})}export{D as default};