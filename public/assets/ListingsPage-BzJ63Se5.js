import{a as e,r as t}from"./index-DxulqDmI.js";import{a as n,c as r,f as i,l as a,n as o,p as s,s as c,t as l}from"./shared-CGJX8-SE.js";import{t as u}from"./DynamicSelect-BTy_KUpP.js";import{n as d,t as f}from"./ListingAssignment-Cn7rmruu.js";import{n as p,r as m,t as h}from"./listingLabels-PK19Am7l.js";import{n as g,r as ee,t as te}from"./scoreExplanation-BvLgsJ6i.js";var _=e(),v=t(),y={"scoring-ready":`آماده امتیازدهی`,"history-only":`فقط سابقه`},b={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`};function x({listing:e,href:t}){let r=e.images?.[0],[i,o]=(0,_.useState)([]),s=[r?.thumbnailUrl,r?.url].find(e=>e&&!i.includes(e)),c=e.lifecycle?.status||`unknown`,l=e.imageCount??e.images?.length??0;return(0,v.jsxs)(`div`,{className:`file-cover${s?` file-cover--photo`:``}`,children:[s&&(0,v.jsx)(`a`,{href:t,tabIndex:-1,"aria-label":`مشاهدهٔ ${e.title||`آگهی`}`,children:(0,v.jsx)(`img`,{src:s,alt:r.alt||``,loading:`lazy`,decoding:`async`,onError:()=>o(e=>[...e,s])})}),(0,v.jsxs)(`div`,{className:`file-cover__labels`,children:[(0,v.jsx)(`span`,{className:`file-status`,"data-status":c,children:ee(e.listingEvidence)}),(0,v.jsxs)(`span`,{className:`file-photos`,children:[(0,v.jsx)(n,{name:`photo`,size:15}),l>0?`${a(l)} تصویر`:`بدون تصویر`]})]})]})}function S({listing:e}){let t=e.pricing||{},n=Number.isFinite(t.deposit)||Number.isFinite(t.rent)||/rent/.test(e.subcategory||``)?[[`ودیعه`,t.deposit],[`اجاره`,t.rent]]:[[`قیمت کل`,t.price],[`هر متر`,t.pricePerMeter]];return(0,v.jsx)(`dl`,{className:`file-prices`,children:n.map(([e,t])=>(0,v.jsxs)(`div`,{children:[(0,v.jsx)(`dt`,{children:e}),(0,v.jsx)(`dd`,{children:Number.isFinite(t)?r(t):`اعلام نشده`})]},e))})}function ne({listing:e,assignments:t}){let r=`/listing/${encodeURIComponent(e.token)}`,o=e.property||{},s=[...new Set([e.neighborhood,e.district].filter(Boolean))].join(`، `),c=e.listingEvidence,l=e.scenarioScore||c?.score,u=e.scenarioScore?e.scenarioEvidence:c?.score,d=[`available`,`stale`].includes(u?.status)&&Number.isFinite(l?.recommendation),p=Object.entries(e.amenities||{}).filter(([,e])=>e===!0),m=[[`متراژ`,Number.isFinite(o.area)?`${a(o.area)} متر`:`—`],[`اتاق`,a(o.rooms)],[`طبقه`,a(o.floor)],[`ساخت`,i(o.constructionYear)]];return(0,v.jsxs)(`article`,{className:`catalog-card market-file`,children:[(0,v.jsx)(x,{listing:e,href:r}),(0,v.jsxs)(`div`,{className:`file-content`,children:[(0,v.jsxs)(`div`,{className:`file-heading`,children:[(0,v.jsxs)(`div`,{className:`file-heading__text`,children:[(0,v.jsxs)(`p`,{className:`file-location`,children:[(0,v.jsx)(n,{name:`location`,size:16}),s||`مکان نامشخص`]}),(0,v.jsx)(`h2`,{children:(0,v.jsx)(`a`,{href:r,children:e.title||`آگهی بدون عنوان`})})]}),d&&(0,v.jsxs)(`div`,{className:`file-score`,children:[(0,v.jsx)(`span`,{children:e.scenarioScore?.scenarioName||`امتیاز بازار`}),(0,v.jsx)(`strong`,{children:a(l.recommendation)}),(0,v.jsxs)(`small`,{children:[`اطمینان مدل `,a(u.confidence),`٪`]}),u.status===`stale`&&(0,v.jsx)(`small`,{children:`تحلیل قدیمی`}),Number.isFinite(l.rank)&&(0,v.jsxs)(`small`,{children:[`رتبهٔ `,a(l.rank)]})]})]}),(0,v.jsx)(S,{listing:e}),!d&&(0,v.jsx)(`p`,{className:`file-description`,children:u?.status===`insufficient-data`?`داده کافی برای امتیاز وجود ندارد`:u?.status===`not-scored`?`هنوز برای این فایل امتیازی تولید نشده`:`اطلاعات امتیاز در دسترس نیست`}),d&&(0,v.jsx)(`p`,{className:`file-description`,children:te(c?.score?.explanations?.[0])||`دلیل امتیاز و اطلاعات مقایسه در جزئیات فایل قابل مشاهده است.`}),(0,v.jsx)(g,{evidence:c,compact:!0}),(0,v.jsx)(`dl`,{className:`file-specs`,children:m.map(([e,t])=>(0,v.jsxs)(`div`,{children:[(0,v.jsx)(`dt`,{children:e}),(0,v.jsx)(`dd`,{children:t})]},e))}),e.description&&(0,v.jsx)(`p`,{className:`file-description`,children:e.description}),(0,v.jsxs)(`div`,{className:`file-tags`,"aria-label":`نوع و ویژگی‌های آگهی`,children:[e.propertyDetails?.propertyType&&(0,v.jsx)(`span`,{children:e.propertyDetails.propertyType}),(0,v.jsx)(`span`,{children:b[e.advertiserType]||`آگهی‌دهنده نامشخص`}),(0,v.jsx)(`span`,{children:y[e.quality?.outcome]||`طبقه‌بندی‌نشده`}),p.slice(0,4).map(([e])=>(0,v.jsx)(`span`,{children:h[e]||e},e))]})]}),(0,v.jsxs)(`div`,{className:`file-actions`,children:[(0,v.jsx)(f,{token:e.token,assignments:t,removed:e.lifecycle?.status===`removed`}),(0,v.jsxs)(`a`,{className:`file-detail`,href:r,children:[`مشاهده جزئیات `,(0,v.jsx)(n,{name:`back`,size:17})]})]})]})}var C=40;function re(e,t,n=0){let r=new AbortController,i,a=!1,o=Date.now()+n;function s(){clearTimeout(i),!(document.hidden||a||r.signal.aborted)&&(i=setTimeout(async()=>{a=!0;try{await e(r.signal)}finally{a=!1,o=Date.now()+t,s()}},Math.max(0,o-Date.now())))}return document.addEventListener(`visibilitychange`,s),s(),()=>{document.removeEventListener(`visibilitychange`,s),clearTimeout(i),r.abort()}}var ie=[{value:`all`,label:`همه`},...Object.entries(m).map(([e,t])=>({value:e,label:t}))],ae=[{value:`all`,label:`همه وضعیت‌ها`},{value:`scoring-ready`,label:`آماده امتیازدهی`},{value:`history-only`,label:`فقط سابقه`}],oe=[{value:`all`,label:`همه آگهی‌دهندگان`},{value:`personal`,label:`فایل شخصی`},{value:`real-estate-business`,label:`مشاور املاک`},{value:`unknown`,label:`نامشخص`}],se=[{value:`all`,label:`همه رده‌ها`},{value:`strong-value`,label:`ارزش قوی`},{value:`promising`,label:`امیدبخش`},{value:`fair`,label:`منصفانه`},{value:`weak-value`,label:`ضعیف`}],ce=`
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
      border: 1px solid ${c.primaryBg2};
      border-radius: 10px;
      font: inherit;
      font-size: .875rem;
      font-weight: 700;
      color: ${c.primary};
      background: ${c.primaryBg};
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
`;function w({id:e,label:t,className:n=``,...r}){return(0,v.jsxs)(`div`,{className:`listing-choice ${n}`,children:[(0,v.jsx)(`label`,{htmlFor:e,children:t}),(0,v.jsx)(u,{id:e,label:t,...r})]})}function le({onApply:e,resultCount:t}){let[n,r]=(0,_.useState)(null),[i,a]=(0,_.useState)(`idle`),[o,s]=(0,_.useState)(``),[c,l]=(0,_.useState)(!1),u=(0,_.useRef)(null),d=(0,_.useRef)(null),f=(0,_.useRef)([]),p=(0,_.useRef)(null);(0,_.useEffect)(()=>{let e=new AbortController;return fetch(`/ai/voice/status`,{signal:e.signal}).then(e=>e.ok?e.json():{enabled:!1}).then(e=>r(!!e.enabled)).catch(()=>r(!1)),()=>e.abort()},[]);let m=()=>{p.current&&window.clearTimeout(p.current),p.current=null,d.current?.getTracks().forEach(e=>e.stop()),d.current=null,u.current=null};(0,_.useEffect)(()=>()=>m(),[]);let h=async t=>{a(`processing`),l(!1),s(`در حال تبدیل صدا و ساخت فیلترها…`);try{let n=await fetch(`/ai/voice/catalog-filters`,{method:`POST`,headers:{"Content-Type":t.type.split(`;`)[0]||`audio/webm`},body:t}),r=await n.json();if(!n.ok)throw Error(r.message||`HTTP ${n.status}`);e(r.filters||{}),s(`درخواست «${r.transcript}» به فیلترهای کاتالوگ تبدیل شد.`)}catch(e){l(!0),s(e.message||`پردازش درخواست صوتی ناموفق بود.`)}finally{a(`idle`)}};return n===!1?(0,v.jsx)(`div`,{className:`catalog-voice`,children:(0,v.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,v.jsx)(`strong`,{children:`جستجوی صوتی`}),(0,v.jsx)(`p`,{children:`برای فعال‌شدن ورودی و خروجی صوتی، کلید سرور OpenAI را تنظیم کنید.`})]})}):(0,v.jsxs)(`div`,{className:`catalog-voice`,children:[(0,v.jsxs)(`div`,{className:`catalog-voice__copy`,children:[(0,v.jsx)(`strong`,{children:`فیلتر با صدای شما`}),(0,v.jsx)(`p`,{children:`مثلاً بگویید: «آپارتمان‌های ونک و میرداماد، بالای ۷۰ امتیاز، شخصی و دارای پارکینگ».`})]}),(0,v.jsxs)(`div`,{className:`catalog-voice__actions`,children:[(0,v.jsxs)(`button`,{className:`catalog-voice__button${i===`recording`?` is-recording`:``}`,type:`button`,disabled:n!==!0||![`idle`,`recording`].includes(i),"aria-pressed":i===`recording`,onClick:i===`recording`?()=>{u.current?.state===`recording`&&u.current.stop()}:async()=>{if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder>`u`){l(!0),s(`مرورگر شما ضبط صدا را پشتیبانی نمی‌کند.`);return}try{let e=await navigator.mediaDevices.getUserMedia({audio:!0});d.current=e,f.current=[];let t=[`audio/webm;codecs=opus`,`audio/ogg;codecs=opus`,`audio/webm`].find(e=>MediaRecorder.isTypeSupported(e)),n=new MediaRecorder(e,t?{mimeType:t}:void 0);u.current=n,n.ondataavailable=e=>{e.data.size&&f.current.push(e.data)},n.onstop=()=>{let e=new Blob(f.current,{type:n.mimeType||`audio/webm`});m(),e.size&&h(e)},n.start(),a(`recording`),l(!1),s(`در حال ضبط؛ درخواست ملک را بگویید. ضبط حداکثر ۲۰ ثانیه است.`),p.current=window.setTimeout(()=>n.stop(),2e4)}catch(e){m(),l(!0),s(e.name===`NotAllowedError`?`برای استفاده از جستجوی صوتی، دسترسی میکروفن را فعال کنید.`:`شروع ضبط صدا ناموفق بود.`)}},children:[(0,v.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,v.jsx)(`rect`,{x:`9`,y:`2`,width:`6`,height:`12`,rx:`3`}),(0,v.jsx)(`path`,{d:`M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8`})]}),i===`recording`?`پایان ضبط`:i===`processing`?`در حال پردازش`:`گفتن فیلترها`]}),(0,v.jsxs)(`button`,{className:`catalog-voice__button`,type:`button`,disabled:n!==!0||i!==`idle`,onClick:async()=>{a(`speaking`),l(!1),s(`در حال ساخت صدای نتیجه با OpenAI…`);try{let e=await fetch(`/ai/voice/speech`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({text:`طبق فیلترهای فعلی، ${t} آگهی منطبق پیدا شده است.`})});if(!e.ok){let t=await e.json().catch(()=>({}));throw Error(t.message||`HTTP ${e.status}`)}let n=URL.createObjectURL(await e.blob()),r=new Audio(n);r.onended=()=>URL.revokeObjectURL(n),r.onerror=()=>URL.revokeObjectURL(n),await r.play(),s(`صدای پخش‌شده با هوش مصنوعی OpenAI تولید شده است.`)}catch(e){l(!0),s(e.message||`ساخت یا پخش صدا ناموفق بود.`)}finally{a(`idle`)}},children:[(0,v.jsxs)(`svg`,{"aria-hidden":`true`,width:`17`,height:`17`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,children:[(0,v.jsx)(`path`,{d:`M11 5 6 9H2v6h4l5 4V5Z`}),(0,v.jsx)(`path`,{d:`M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12`})]}),`شنیدن نتیجه`]})]}),o&&(0,v.jsx)(`p`,{className:`catalog-voice__status`,role:c?`alert`:`status`,"data-error":c,children:o})]})}function T(){s();let e=new URLSearchParams(window.location.search),[t,r]=(0,_.useState)([]),[i,c]=(0,_.useState)(!0),[u,f]=(0,_.useState)(null),[m,h]=(0,_.useState)(e.get(`q`)||``),[g,ee]=(0,_.useState)(!1),te=(0,_.useRef)(null),[y,b]=(0,_.useState)([...new Set(e.getAll(`district`).filter(e=>e&&e!==`all`))]),[x,S]=(0,_.useState)(e.get(`category`)||`all`),[T,ue]=(0,_.useState)(e.get(`readiness`)||`all`),[E,de]=(0,_.useState)(e.get(`status`)||`active`),[D,fe]=(0,_.useState)(e.get(`advertiserType`)||`all`),[O,pe]=(0,_.useState)(e.get(`scenario`)||`all`),[me,he]=(0,_.useState)([]),[ge,_e]=(0,_.useState)(!1),[ve,ye]=(0,_.useState)(0),[k,be]=(0,_.useState)({districts:[],categories:[],bounds:{}}),xe=(0,_.useMemo)(()=>[...new Set([...k.districts,...y])].map(e=>({value:e,label:e})),[k.districts,y]),Se=(0,_.useMemo)(()=>{let e=new Set(k.categories);return x!==`all`&&e.add(x),[{value:`all`,label:`همه دسته‌ها`},...Array.from(e,e=>({value:e,label:p(e)}))]},[k.categories,x]),Ce=(0,_.useMemo)(()=>{let e=me.map(e=>({value:e.scenarioId,label:e.name}));return O!==`all`&&!e.some(e=>e.value===O)&&e.push({value:O,label:`سناریوی انتخاب‌شده`}),[{value:`all`,label:`امتیاز اصلی بازار`},...e]},[me,O]),[A,we]=(0,_.useState)(0),[j,M]=(0,_.useState)(e.get(`minPrice`)||``),[N,P]=(0,_.useState)(e.get(`maxPrice`)||``),[F,I]=(0,_.useState)(e.get(`minPricePerMeter`)||``),[L,R]=(0,_.useState)(e.get(`maxPricePerMeter`)||``),[z,Te]=(0,_.useState)(e.get(`minArea`)||``),[B,Ee]=(0,_.useState)(e.get(`maxArea`)||``),[V,De]=(0,_.useState)(e.get(`minRooms`)||``),[H,Oe]=(0,_.useState)(e.get(`minYear`)||``),[U,ke]=(0,_.useState)(e.get(`minScore`)||``),[W,Ae]=(0,_.useState)(e.get(`maxScore`)||``),[G,je]=(0,_.useState)(e.get(`minConfidence`)||``),[K,Me]=(0,_.useState)(e.get(`maxRisk`)||``),[q,Ne]=(0,_.useState)(e.get(`scoreBand`)||`all`),[J,Pe]=(0,_.useState)(e.getAll(`amenity`)),Y=JSON.stringify([m,y,x,T,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,J]),[Fe,Ie]=(0,_.useState)({page:0,filterKey:Y}),X=Fe.filterKey===Y?Fe.page:0;(0,_.useEffect)(()=>{c(!0),f(null);let e=!1;return re(async t=>{let n=new URLSearchParams({limit:String(C),offset:String(X*C)}),i=(e,t)=>{t&&t!==`all`&&n.set(e,t)};i(`q`,m.trim()),y.forEach(e=>n.append(`district`,e)),i(`category`,x),i(`readiness`,T),i(`status`,E),i(`advertiserType`,D),i(`minPrice`,j),i(`maxPrice`,N),i(`minPricePerMeter`,F),i(`maxPricePerMeter`,L),i(`minArea`,z),i(`maxArea`,B),i(`minRooms`,V),i(`minYear`,H),i(`minScore`,U),i(`maxScore`,W),i(`minConfidence`,G),i(`maxRisk`,K),i(`scoreBand`,q),J.forEach(e=>n.append(`amenity`,e));let a=O===`all`?`/listings?${n}`:`/scoring-scenarios/${encodeURIComponent(O)}/scores?${n}`;await fetch(a,{signal:t,cache:`no-store`,headers:{accept:`application/json`}}).then(async e=>{if(e.ok)return e.json();if(O!==`all`&&e.status<500){let t={"scenario-not-found":`این سناریو در دسترس نیست. سناریوی دیگری انتخاب کنید.`,"scores-not-generated":`هنوز امتیاز پایه‌ای برای رتبه‌بندی فایل‌ها ثبت نشده است.`}[(await e.json().catch(()=>({}))).error];if(t)throw Object.assign(Error(t),{status:e.status})}throw Object.assign(Error(`HTTP ${e.status}`),{status:e.status})}).then(n=>{if(t.aborted)return;f(null);let i=Math.max(0,Math.ceil((n.total||0)/C)-1);if(X>i){Ie({page:i,filterKey:Y});return}r(n.listings||[]),we(n.total||0),e=!0}).catch(n=>{t.aborted||(n.status>=400&&n.status<500&&![408,429].includes(n.status)&&(e=!1),f({message:n.message,showPrevious:e}))}).finally(()=>{t.aborted||c(!1)})},6e4,250)},[m,y,x,T,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,J,X,Y]),(0,_.useEffect)(()=>re(async e=>{try{let t=await fetch(`/listing-facets`,{signal:e,cache:`no-store`});if(t.ok){let n=await t.json();e.aborted||be(n)}}catch{}},3e5),[]),(0,_.useEffect)(()=>{let e=new AbortController;return fetch(`/scoring-scenarios`,{signal:e.signal,headers:{accept:`application/json`}}).then(async e=>{if(!e.ok)throw Error();let{scenarios:t}=await e.json();if(!Array.isArray(t))throw Error();he(t)}).catch(()=>{e.signal.aborted||_e(!0)}),()=>e.abort()},[ve]);let Z=t,Le=d(Z.map(e=>e.token)),Re=Math.ceil(A/C),ze=e=>{Ie({page:e,filterKey:Y}),document.getElementById(`catalog-results`)?.scrollIntoView({block:`start`})};(0,_.useEffect)(()=>{let e=new URLSearchParams;m&&e.set(`q`,m),y.forEach(t=>e.append(`district`,t)),x!==`all`&&e.set(`category`,x),T!==`all`&&e.set(`readiness`,T),D!==`all`&&e.set(`advertiserType`,D),O!==`all`&&e.set(`scenario`,O),E!==`active`&&e.set(`status`,E),[[`minPrice`,j],[`maxPrice`,N],[`minPricePerMeter`,F],[`maxPricePerMeter`,L],[`minArea`,z],[`maxArea`,B],[`minRooms`,V],[`minYear`,H],[`minScore`,U],[`maxScore`,W],[`minConfidence`,G],[`maxRisk`,K]].forEach(([t,n])=>{n&&e.set(t,n)}),J.forEach(t=>e.append(`amenity`,t)),q!==`all`&&e.set(`scoreBand`,q),window.history.replaceState(null,``,`/catalog${e.size?`?${e}`:``}`)},[m,y,x,T,E,D,O,j,N,F,L,z,B,V,H,U,W,G,K,q,J]);let Be=()=>{h(``),b([]),S(`all`),ue(`all`),de(`active`),fe(`all`),pe(`all`),M(``),P(``),I(``),R(``),Te(``),Ee(``),De(``),Oe(``),ke(``),Ae(``),je(``),Me(``),Ne(`all`),Pe([])},Ve=e=>Pe(t=>t.includes(e)?t.filter(t=>t!==e):[...t,e]),He=e=>{let t=e=>Number.isFinite(e)?String(e):``;h(e.query||``),b(Array.isArray(e.districts)?e.districts:[]),S(e.category||`all`),ue(e.readiness||`all`),de(e.status||`active`),fe(e.advertiserType||`all`),pe(e.scenarioId||`all`),M(t(e.minPrice)),P(t(e.maxPrice)),I(t(e.minPricePerMeter)),R(t(e.maxPricePerMeter)),Te(t(e.minArea)),Ee(t(e.maxArea)),De(t(e.minRooms)),Oe(t(e.minYear)),ke(t(e.minScore)),Ae(t(e.maxScore)),je(t(e.minConfidence)),Me(t(e.maxRisk)),Ne(e.scoreBand||`all`),Pe(Array.isArray(e.amenities)?e.amenities:[])},Q=[T!==`all`,D!==`all`,!!j,!!N,!!F,!!L,!!z,!!B,!!V,!!H,!!U,!!W,!!G,!!K,q!==`all`].filter(Boolean).length+J.length,$=Q+y.length+Number(x!==`all`)+Number(E!==`active`)+Number(O!==`all`);return(0,v.jsxs)(`div`,{className:`listings-page`,dir:`rtl`,children:[(0,v.jsx)(`style`,{children:ce}),(0,v.jsx)(o,{active:`listings`}),(0,v.jsxs)(`main`,{className:`listings-main`,id:`main-content`,tabIndex:-1,children:[(0,v.jsxs)(`header`,{className:`listings-hero`,children:[(0,v.jsxs)(`div`,{children:[(0,v.jsxs)(`span`,{className:`location-kicker`,children:[(0,v.jsx)(n,{name:`database`,size:17}),` فهرست داده‌های عمومی`]}),(0,v.jsx)(`h1`,{children:`آگهی‌های جمع‌آوری‌شده`}),(0,v.jsx)(`p`,{children:`جزئیات عمومی ملک‌ها، دسته‌بندی‌شده بر اساس مکان، نوع آگهی، وضعیت انتشار و آمادگی تحلیل.`})]}),(0,v.jsxs)(`div`,{className:`listing-total`,children:[(0,v.jsx)(`strong`,{children:a(A)}),(0,v.jsx)(`span`,{children:`آگهی منطبق`})]})]}),(0,v.jsxs)(`section`,{className:`listing-filters`,"aria-label":`فیلتر آگهی‌ها`,children:[(0,v.jsxs)(`div`,{className:`listing-filters__toolbar`,children:[(0,v.jsx)(`h2`,{children:`فیلتر آگهی‌ها`}),(0,v.jsxs)(`button`,{type:`button`,className:`listing-filters__toggle`,ref:te,"aria-expanded":g,"aria-controls":`catalog-filter-options`,onClick:()=>ee(e=>!e),children:[(0,v.jsx)(n,{name:`sliders`,size:17}),g?`بستن فیلترها`:`فیلترها`,$>0&&(0,v.jsxs)(`span`,{className:`listing-filters__toggle-count`,children:[`(`,a($),` فعال)`]})]}),(0,v.jsx)(`button`,{className:`listing-reset`,type:`button`,"data-idle":!$&&!m,onClick:Be,children:`پاک‌کردن فیلترها`})]}),(0,v.jsxs)(`label`,{className:`listing-filter listing-filter--search`,htmlFor:`listing-search`,children:[(0,v.jsx)(`span`,{children:`جستجو`}),(0,v.jsx)(`span`,{className:`listing-search__icon`,"aria-hidden":`true`,children:(0,v.jsxs)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[(0,v.jsx)(`circle`,{cx:`10.8`,cy:`10.8`,r:`6.7`}),(0,v.jsx)(`path`,{d:`m16 16 4.2 4.2`})]})}),(0,v.jsx)(`input`,{id:`listing-search`,value:m,onChange:e=>h(e.target.value),placeholder:`عنوان، محله یا شناسه آگهی`})]}),(0,v.jsxs)(`div`,{id:`catalog-filter-options`,className:`listing-filters__options`,"data-expanded":g,children:[(0,v.jsx)(le,{onApply:He,resultCount:A}),(0,v.jsx)(w,{id:`district-filter`,label:`محله‌ها`,className:`listing-filter--district`,options:xe,value:y,onChange:b,multiple:!0,searchable:!0,placeholder:`همه محله‌ها`,searchPlaceholder:`جستجوی محله`}),(0,v.jsx)(w,{id:`category-filter`,label:`دسته`,value:x,onChange:S,options:Se}),(0,v.jsx)(w,{id:`lifecycle-filter`,label:`وضعیت انتشار`,value:E,onChange:de,options:ie}),(0,v.jsx)(w,{id:`scenario-filter`,label:`سناریوی مرتب‌سازی`,value:O,onChange:pe,options:Ce,searchable:!0}),(0,v.jsx)(`p`,{className:`scenario-filter-note`,children:O===`all`?`فیلتر امتیاز بر اساس آخرین مدل فعال بازار اعمال می‌شود.`:`نتایج با امتیاز سناریوی انتخاب‌شده دوباره محاسبه و از بیشترین امتیاز مرتب می‌شوند.`}),ge&&(0,v.jsxs)(`div`,{className:`scenario-filter-note`,role:`alert`,children:[`دریافت فهرست سناریوها ناموفق بود.`,` `,(0,v.jsx)(`button`,{type:`button`,onClick:()=>{_e(!1),ye(e=>e+1)},children:`تلاش دوباره`})]}),y.length>0&&(0,v.jsx)(`div`,{className:`listing-filter-chips`,"aria-label":`محله‌های انتخاب‌شده`,children:y.map(e=>(0,v.jsxs)(`button`,{type:`button`,onClick:()=>b(t=>t.filter(t=>t!==e)),children:[e,(0,v.jsx)(`span`,{"aria-hidden":`true`,children:`×`})]},e))}),(0,v.jsxs)(`details`,{className:`listing-filters__advanced`,defaultOpen:Q>0,children:[(0,v.jsxs)(`summary`,{children:[(0,v.jsx)(`span`,{children:`فیلترهای بیشتر`}),Q>0&&(0,v.jsx)(`span`,{className:`listing-filters__count`,children:a(Q)}),(0,v.jsx)(`span`,{className:`listing-filters__chevron`,"aria-hidden":`true`,children:(0,v.jsx)(`svg`,{width:`18`,height:`18`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`1.9`,strokeLinecap:`round`,strokeLinejoin:`round`,children:(0,v.jsx)(`path`,{d:`m6 9 6 6 6-6`})})})]}),(0,v.jsxs)(`div`,{className:`listing-filters__advanced-body`,children:[(0,v.jsx)(w,{id:`readiness-filter`,label:`پوشش داده`,value:T,onChange:ue,options:ae}),(0,v.jsx)(w,{id:`advertiser-filter`,label:`نوع آگهی‌دهنده`,value:D,onChange:fe,options:oe}),(0,v.jsxs)(`div`,{className:`listing-range-card`,children:[(0,v.jsx)(`strong`,{children:O===`all`?`امتیاز اصلی بازار`:`امتیاز سناریوی انتخاب‌شده`}),(0,v.jsxs)(`label`,{children:[`از`,(0,v.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:U,onChange:e=>ke(e.target.value),placeholder:`۰`})]}),(0,v.jsxs)(`label`,{children:[`تا`,(0,v.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:W,onChange:e=>Ae(e.target.value),placeholder:`۱۰۰`})]})]}),(0,v.jsx)(w,{id:`score-band-filter`,label:`رده امتیاز`,value:q,onChange:Ne,options:se}),(0,v.jsxs)(`label`,{className:`listing-filter`,children:[(0,v.jsx)(`span`,{children:`حداقل اطمینان`}),(0,v.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:G,onChange:e=>je(e.target.value),placeholder:`مثلاً ۶۰`})]}),(0,v.jsxs)(`label`,{className:`listing-filter`,children:[(0,v.jsx)(`span`,{children:`حداکثر ریسک`}),(0,v.jsx)(`input`,{inputMode:`numeric`,min:`0`,max:`100`,value:K,onChange:e=>Me(e.target.value),placeholder:`مثلاً ۳۰`})]}),(0,v.jsxs)(`div`,{className:`listing-range-card`,children:[(0,v.jsx)(`strong`,{children:`قیمت کل`}),(0,v.jsxs)(`label`,{children:[`از`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:j,onChange:e=>M(e.target.value),placeholder:`حداقل تومان`})]}),(0,v.jsxs)(`label`,{children:[`تا`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:N,onChange:e=>P(e.target.value),placeholder:`حداکثر تومان`})]})]}),(0,v.jsxs)(`div`,{className:`listing-range-card`,children:[(0,v.jsx)(`strong`,{children:`قیمت هر متر`}),(0,v.jsxs)(`label`,{children:[`از`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:F,onChange:e=>I(e.target.value),placeholder:`حداقل`})]}),(0,v.jsxs)(`label`,{children:[`تا`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:L,onChange:e=>R(e.target.value),placeholder:`حداکثر`})]})]}),(0,v.jsxs)(`div`,{className:`listing-range-card`,children:[(0,v.jsx)(`strong`,{children:`متراژ`}),(0,v.jsxs)(`label`,{children:[`از`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:z,onChange:e=>Te(e.target.value),placeholder:`حداقل متر`})]}),(0,v.jsxs)(`label`,{children:[`تا`,(0,v.jsx)(`input`,{inputMode:`numeric`,value:B,onChange:e=>Ee(e.target.value),placeholder:`حداکثر متر`})]})]}),(0,v.jsxs)(`label`,{className:`listing-filter`,children:[(0,v.jsx)(`span`,{children:`حداقل اتاق`}),(0,v.jsx)(`input`,{inputMode:`numeric`,value:V,onChange:e=>De(e.target.value),placeholder:`مثلاً ۲`})]}),(0,v.jsxs)(`label`,{className:`listing-filter`,children:[(0,v.jsx)(`span`,{children:`حداقل سال ساخت`}),(0,v.jsx)(`input`,{inputMode:`numeric`,value:H,onChange:e=>Oe(e.target.value),placeholder:`مثلاً ۱۳۹۵`})]}),(0,v.jsxs)(`fieldset`,{className:`amenity-filter`,children:[(0,v.jsx)(`legend`,{children:`امکانات الزامی`}),[[`elevator`,`آسانسور`],[`parking`,`پارکینگ`],[`storage`,`انباری`],[`balcony`,`بالکن`]].map(([e,t])=>(0,v.jsx)(`button`,{type:`button`,"aria-pressed":J.includes(e),className:J.includes(e)?`is-active`:``,onClick:()=>Ve(e),children:t},e))]})]})]}),(0,v.jsx)(`button`,{type:`button`,className:`listing-filters__show-results`,onClick:()=>{ee(!1),te.current?.focus()},children:`دیدن نتایج`})]})]}),(0,v.jsx)(`div`,{id:`catalog-results`,className:`listing-results`,role:`status`,"aria-live":`polite`,children:i?`در حال دریافت نتایج`:u&&!u.showPrevious?`دریافت نتایج ناموفق بود`:A>0?`نمایش ${a(X*C+1)} تا ${a(X*C+Z.length)} از ${a(A)} آگهی منطبق`:`آگهی منطبقی پیدا نشد`}),i&&(0,v.jsx)(`div`,{className:`location-state`,children:`در حال بارگذاری آگهی‌ها…`}),u&&(0,v.jsx)(`div`,{className:`location-state location-state--error`,children:u.showPrevious?`به‌روزرسانی انجام نشد. آخرین نتیجه نمایش داده می‌شود و به‌روزرسانی دوباره انجام خواهد شد.`:`بارگذاری ناموفق بود: ${u.message}`}),!i&&(!u||u.showPrevious)&&(0,v.jsxs)(`section`,{className:`catalog-grid`,"aria-label":`نتایج آگهی‌ها`,children:[Z.map(e=>(0,v.jsx)(ne,{listing:e,assignments:Le},e.token)),!Z.length&&(0,v.jsxs)(`div`,{className:`catalog-empty`,children:[(0,v.jsx)(n,{name:`database`,size:32}),(0,v.jsx)(`h2`,{children:`آگهی منطبقی پیدا نشد`}),(0,v.jsx)(`p`,{children:`فیلترها را تغییر دهید یا پاک کنید.`}),(0,v.jsx)(`button`,{type:`button`,onClick:Be,children:`نمایش آگهی‌های فعال`})]})]}),(!u||u.showPrevious)&&Re>1&&(0,v.jsxs)(`nav`,{className:`catalog-pagination`,"aria-label":`صفحه‌بندی آگهی‌ها`,children:[(0,v.jsx)(`button`,{type:`button`,disabled:i||X===0,onClick:()=>ze(X-1),children:`صفحه قبل`}),(0,v.jsxs)(`span`,{children:[`صفحه `,a(X+1),` از `,a(Re)]}),(0,v.jsx)(`button`,{type:`button`,disabled:i||X+1>=Re,onClick:()=>ze(X+1),children:`صفحه بعد`})]})]}),(0,v.jsx)(l,{})]})}export{T as default};