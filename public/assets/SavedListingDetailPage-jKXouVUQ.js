const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/DivarConnection-DHHm3uBO.js","assets/index-BAVdekOh.js","assets/index-Bzfu39jq.css","assets/DivarConnection-DYNw82-q.css"])))=>i.map(i=>d[i]);
import{i as e,n as t,o as n,t as r}from"./index-BAVdekOh.js";import{a as i,i as a,o,t as s}from"./listingLabels-CkJKsrfI.js";import{a as c,l,m as u,n as d,p as f,s as p,t as m,u as h}from"./shared-o7dq5O_-.js";import{n as g,t as _}from"./ListingAssignment-4ZN9oy9-.js";import{n as v,t as ee}from"./ListingImageGallery-D4iXPYLi.js";import{n as te,r as y,t as ne}from"./scoreExplanation-DU294_Na.js";var b=n(),x=e(),S=`https://static.neshan.org/sdk/maplibre/styles/light.json`,C;function re(){return C||=r(()=>import(`./neshan-maplibre-sdk-CW35iM0t.js`).then(e=>e.default),[]),C}function w(e){return Number.isFinite(e?.latitude)&&Number.isFinite(e?.longitude)}function T(e,t){let n=document.createElement(`button`);return n.type=`button`,n.className=`neshan-place-marker neshan-place-marker--${e}`,n.textContent=e===`property`?`ملک`:e===`metro`?`م`:`ا`,n.setAttribute(`aria-label`,t),n.title=t,n}function E(e,t){let n=document.createElement(`div`);n.className=`neshan-map-popup`;let r=document.createElement(`strong`);r.textContent=e;let i=document.createElement(`span`);return i.textContent=t,n.append(r,i),n}function D(e){if(Number.isFinite(e.routeDurationSeconds)){let t=Math.max(1,Math.round(e.routeDurationSeconds/60));return`${h(e.routeDistanceMeters)} متر · ${h(t)} دقیقه پیاده`}return`${h(e.distanceMeters)} متر`}function ie({coordinates:e,places:t=[]}){let n=(0,b.useRef)(null),r=(0,b.useRef)(null),i=(0,b.useRef)(null),[a,o]=(0,b.useState)(!1),[s,c]=(0,b.useState)(`idle`),[l,u]=(0,b.useState)(``);return(0,b.useEffect)(()=>{if(!w(e)||a||!n.current||!(`IntersectionObserver`in window))return;let t=new IntersectionObserver(e=>{e.some(e=>e.isIntersecting)&&(o(!0),t.disconnect())},{rootMargin:`320px 0px`});return t.observe(n.current),()=>t.disconnect()},[e?.latitude,e?.longitude,a]),(0,b.useEffect)(()=>{if(!w(e)||!a)return;let n=new AbortController,o=!1;return c(`loading`),u(``),Promise.all([re(),fetch(`/map-config`,{signal:n.signal,headers:{accept:`application/json`}}).then(async e=>{let t=await e.json();if(!e.ok)throw Error(`HTTP ${e.status}`);return t})]).then(([n,a])=>{if(o||!r.current)return;if(!a.key)throw Error(`کلید عمومی نقشه نشان تنظیم نشده است.`);i.current?.remove();let s=[e.longitude,e.latitude],l=new n.Map({container:r.current,style:S,center:s,zoom:15,minZoom:2,maxZoom:21,trackResize:!0,apiKey:a.key,logoPosition:`bottom-left`,copyRightPosition:`bottom-right`});l.addControl(new n.NavigationControl({showCompass:!1}),`top-left`);let d=new n.LngLatBounds(s,s),f=new n.Popup({offset:22}).setDOMContent(E(`موقعیت تقریبی ملک`,`مختصات عمومی ذخیره‌شده برای آگهی`));new n.Marker({element:T(`property`,`موقعیت تقریبی ملک`),anchor:`bottom`}).setLngLat(s).setPopup(f).addTo(l);for(let e of t.filter(e=>w(e.coordinates))){let t=e.category===`metro-station`?`metro`:`bus`,r=[e.coordinates.longitude,e.coordinates.latitude],i=`${e.title}، ${D(e)}`;new n.Marker({element:T(t,i),anchor:`bottom`}).setLngLat(r).setPopup(new n.Popup({offset:18}).setDOMContent(E(e.title,D(e)))).addTo(l),d.extend(r)}t.some(e=>w(e.coordinates))&&l.fitBounds(d,{padding:54,maxZoom:16,duration:0}),l.once(`load`,()=>{o||c(`ready`)}),l.on(`error`,e=>{!o&&e?.error&&u(`بخشی از داده‌های نقشه نشان بارگذاری نشد.`)}),i.current=l}).catch(e=>{!o&&e.name!==`AbortError`&&(c(`error`),u(e.message))}),()=>{o=!0,n.abort(),i.current?.remove(),i.current=null}},[e?.latitude,e?.longitude,t,a]),w(e)?(0,x.jsx)(`div`,{className:`listing-map-shell`,ref:n,children:a?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`div`,{className:`listing-map`,ref:r,"aria-label":`نقشه موقعیت تقریبی ملک، مترو و ایستگاه اتوبوس`}),s===`loading`&&(0,x.jsx)(`p`,{className:`listing-map-loading`,role:`status`,children:`در حال بارگذاری نقشه نشان…`}),l&&(0,x.jsx)(`p`,{className:`listing-map-error`,role:`alert`,children:l}),(0,x.jsxs)(`div`,{className:`listing-map-legend`,"aria-label":`راهنمای نشانگرهای نقشه`,children:[(0,x.jsxs)(`span`,{children:[(0,x.jsx)(`i`,{className:`legend-property`}),`ملک`]}),(0,x.jsxs)(`span`,{children:[(0,x.jsx)(`i`,{className:`legend-metro`}),`مترو`]}),(0,x.jsxs)(`span`,{children:[(0,x.jsx)(`i`,{className:`legend-bus`}),`اتوبوس`]})]})]}):(0,x.jsxs)(`div`,{className:`listing-map-deferred`,"aria-label":`پیش‌نمایش نقشه موقعیت تقریبی ملک`,children:[(0,x.jsx)(`span`,{"aria-hidden":`true`,children:`⌖`}),(0,x.jsx)(`strong`,{children:`نقشه در زمان نیاز بارگذاری می‌شود`}),(0,x.jsx)(`small`,{children:`برای کاهش مصرف اینترنت، فایل نقشه تا رسیدن شما به این بخش دریافت نمی‌شود.`}),(0,x.jsx)(`button`,{type:`button`,onClick:()=>o(!0),children:`نمایش نقشه`})]})}):(0,x.jsx)(`div`,{className:`listing-map-empty`,children:`مختصات عمومی برای این آگهی موجود نیست.`})}function O(e){let t=e?.property||{},n=e?.amenities||{},r=[],i=[];return n.parking===!1&&r.push(`پارکینگ ندارد`),n.elevator===!1&&Number.isFinite(t.floor)&&t.floor>0?r.push(`طبقه بالای همکف بدون آسانسور`):n.elevator===!1&&r.push(`آسانسور ندارد`),(!Number.isFinite(t.area)||t.area<=0)&&i.push(`متراژ`),Number.isFinite(t.constructionYear)||i.push(`سال ساخت`),Number.isFinite(t.floor)||i.push(`طبقه`),e?.propertyDetails?.deedType?.trim()||i.push(`نوع سند`),typeof n.parking!=`boolean`&&i.push(`وضعیت پارکینگ`),typeof n.elevator!=`boolean`&&i.push(`وضعیت آسانسور`),{highlights:r,missing:i}}function k(e){let t=e?.listing,n=t?.evidence?.comparableCount,r=t?.valuation?.nearbyPricePerMeter,i=t?.asking?.askingPricePerMeter;if(!Number.isInteger(n)||n<5||!Number.isFinite(r)||r<=0||!Number.isFinite(i)||i<=0)return null;let a=i-r;return{sampleCount:n,reference:r,asking:i,difference:a,percent:a/r*100}}var A=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function j(e){if(!e)return`نامشخص`;let t=new Date(e);return Number.isNaN(t.valueOf())?`نامشخص`:A.format(t)}function ae({listing:e,scoreDetail:t,scoreLoading:n}){let{highlights:r,missing:i}=O(e),o=k(t),s=o&&Math.abs(o.percent)>=.05?o.percent>0?`بالاتر`:`پایین‌تر`:null;return(0,x.jsxs)(`section`,{className:`listing-decision`,"aria-labelledby":`listing-decision-title`,children:[(0,x.jsxs)(`div`,{className:`listing-decision__heading`,children:[(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`span`,{className:`listing-decision__eyebrow`,children:`نگاه سریع`}),(0,x.jsx)(`h2`,{id:`listing-decision-title`,children:`خلاصه بررسی آگهی`})]}),(0,x.jsxs)(`a`,{href:`#owj-specs`,children:[`مشخصات کامل `,(0,x.jsx)(c,{name:`back`,size:15})]})]}),(0,x.jsxs)(`dl`,{className:`listing-decision__facts`,children:[a(e).map(([e,t])=>(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:e}),(0,x.jsx)(`dd`,{children:l(t)})]},e)),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:`وضعیت آگهی`}),(0,x.jsx)(`dd`,{children:y(e.listingEvidence)})]}),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:`آخرین مشاهده آگهی`}),(0,x.jsx)(`dd`,{children:j(e.lastSeenAt)})]}),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:`آخرین بررسی جزئیات و قیمت`}),(0,x.jsx)(`dd`,{children:j(e.lifecycle?.detailFetchedAt)})]})]}),(0,x.jsxs)(`div`,{className:`listing-decision__columns`,children:[(0,x.jsxs)(`div`,{className:`listing-decision__column`,children:[(0,x.jsxs)(`h3`,{children:[(0,x.jsx)(c,{name:`alert`,size:17}),` نکات قابل توجه`]}),r.length>0?(0,x.jsx)(`ul`,{className:`listing-decision__notes`,children:r.map(e=>(0,x.jsx)(`li`,{children:e},e))}):(0,x.jsx)(`p`,{children:`مورد مشخصی از اطلاعات موجود شناسایی نشد.`}),i.length>0&&(0,x.jsxs)(`p`,{className:`listing-decision__missing`,children:[(0,x.jsx)(`strong`,{children:`اطلاعات نامشخص:`}),` `,i.join(`، `)]})]}),(0,x.jsxs)(`div`,{className:`listing-decision__column listing-decision__comparison`,children:[(0,x.jsxs)(`h3`,{children:[(0,x.jsx)(c,{name:`trend`,size:17}),` مقایسه قیمت هر متر`]}),n?(0,x.jsx)(`p`,{role:`status`,children:`در حال دریافت تحلیل قیمت…`}):o?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsx)(`p`,{className:`listing-decision__result`,children:s?(0,x.jsxs)(x.Fragment,{children:[(0,x.jsxs)(`strong`,{children:[h(Math.round(Math.abs(o.percent)*10)/10),`٪ `,s]}),` `,`از مبنای نمونه‌ها`]}):(0,x.jsx)(`strong`,{children:`تقریباً برابر با مبنای نمونه‌ها`})}),(0,x.jsxs)(`p`,{children:[`قیمت هر متر آگهی در زمان تحلیل:`,` `,(0,x.jsx)(`b`,{children:l(o.asking)})]}),(0,x.jsxs)(`p`,{children:[`میانه وزنی تعدیل‌شده نمونه‌ها:`,` `,(0,x.jsx)(`b`,{children:l(o.reference)})]}),s&&(0,x.jsxs)(`p`,{children:[`اختلاف هر متر:`,` `,(0,x.jsx)(`b`,{children:l(Math.abs(o.difference))})]}),(0,x.jsxs)(`small`,{children:[`بر اساس `,h(o.sampleCount),` آگهی مشابه در تحلیل `,j(t.generatedAt),`. قیمت‌ها پیشنهادی‌اند، نه قیمت معامله قطعی؛ مبنای مقایسه برای تفاوت ویژگی‌های ملک تعدیل شده است.`]}),(0,x.jsxs)(`a`,{href:`#owj-comparables`,children:[`مشاهده نمونه‌ها `,(0,x.jsx)(c,{name:`back`,size:14})]})]}):(0,x.jsx)(`p`,{children:`تحلیل قیمت با حداقل ۵ نمونه مشابه معتبر در دسترس نیست.`})]})]})]})}var M=864e5,N=(e,t)=>{if(!e)return null;let n=new Date(e);return Number.isFinite(n.getTime())&&n.getTime()<=t.getTime()+3e5?n:null};function P(e){let t=e?.lifecycle||{};return([`not-seen`,`possibly-removed`].includes(t.status)||t.status===`removed`&&t.removalReason===`repeated-absence`)&&t.lastReconciledCycleId||t.lastConfirmedRunId||null}function oe(e={},t,n=null,r=new Date){let i=e.lifecycle||{},a=N(i.detailFetchedAt,r),o=N(e.lastSeenAt,r),s=N(i.lastContentChangedAt,r),c=N(e.firstSeenAt,r),l=s&&c&&s.getTime()<=c.getTime()?null:s,u=N(t?.generatedAt,r),d=`unknown`;i.status===`removed`?d=i.removalReason===`policy`?`excluded`:i.removalReason===`repeated-absence`?`possibly-removed`:`unknown`:[`not-seen`,`possibly-removed`].includes(i.status)?d=`needs-review`:i.status===`active`&&(d=a&&r-a<=14*M?`active`:`needs-review`);let f=n?.snapshot?.completeness?.status,p=[`complete`,`partial`,`failed`,`stopped`,`running`].includes(f)?f:[`starting`,`discovering`,`processing`].includes(n?.status)?`running`:[`failed`,`stopped`].includes(n?.status)?n.status:`unknown`,m=Number.isFinite(t?.recommendation)?t.recommendation:null,h=Number.isFinite(t?.confidence)&&t.confidence>=0&&t.confidence<=100?t.confidence:null,g=t===void 0,_=t===null&&e.quality?.outcome!==`history-only`,v=e.quality?.outcome===`history-only`||!g&&!_&&(m===null||h===null),ee=!u||!a||r-u>30*M||r-a>14*M||l&&u&&l>u;return{availability:d,lastSeenAt:o?.toISOString()||null,lastDetailCheckAt:a?.toISOString()||null,lastObservedChangeAt:l?.toISOString()||null,run:{id:P(e),completeness:p,failedDetails:Number.isFinite(n?.snapshot?.completeness?.failedDetails)?n.snapshot.completeness.failedDetails:null},score:{status:v?`insufficient-data`:g?`unavailable`:_?`not-scored`:ee?`stale`:`available`,recommendation:v||g||_?null:m,confidence:v||g||_?null:h,generatedAt:u?.toISOString()||null,explanations:Array.isArray(t?.snapshot?.explanations)?t.snapshot.explanations.filter(e=>typeof e==`string`).slice(0,2).map(e=>e.slice(0,240)):[]}}}var se=(0,b.lazy)(()=>r(()=>import(`./DivarConnection-DHHm3uBO.js`),__vite__mapDeps([0,1,2,3]))),F={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`,unknown:`نامشخص`},ce={deedType:`نوع سند`,buildingDirection:`جهت ساختمان`,unitPosition:`موقعیت واحد`,propertyType:`نوع ملک`,buildingCondition:`وضعیت بنا`,heating:`گرمایش`,cooling:`سرمایش`},I={"strong-value":`فرصت خرید بسیار خوب`,promising:`ارزش بررسی دارد`,fair:`قیمت نسبتاً منصفانه`,"weak-value":`ارزش خرید پایین`};function L(e){return e==null||typeof e!=`string`&&typeof e!=`number`?e:String(e).replace(/[0-9\u0660-\u0669]/g,e=>{let t=e.charCodeAt(0),n=t>=1632?t-1632:t-48;return String.fromCharCode(1776+n)})}var R=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeZone:`Asia/Tehran`}),z=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function le(e,t){let n=e?.at||e?.text||t,r=e?.firstSeenFallback||e?.source===`first-seen-fallback`||!e?.at&&!e?.text&&t;if(!n)return`زمان ثبت نامشخص`;if(typeof n==`string`&&/^\d{4}-\d{2}-\d{2}(?:T|\s|$)/.test(n)){let e=new Date(n);if(!Number.isNaN(e.valueOf())){let t=/[T\s]\d{2}:\d{2}/.test(n)?z.format(e):R.format(e);return r?`اولین مشاهده: ${t}`:`زمان انتشار: ${t}`}}return L(n)}function ue(e){let t=Number.isFinite(e.routeDistanceMeters)?e.routeDistanceMeters:e.distanceMeters,n=Number.isFinite(e.routeDurationSeconds)?Math.max(1,Math.round(e.routeDurationSeconds/60)):null;return{distance:`${h(t)} متر`,duration:n===null?null:`${h(n)} دقیقه پیاده`}}var B=`
.owj-detail-page {
  min-height: 100svh;
  min-width: 0;
  background: ${p.bg};
  color: ${p.text};
  font-family: var(--font-family);
  direction: rtl;
  overflow-x: clip;
  text-align: right;
  -webkit-font-smoothing: antialiased;
}
.owj-detail-page *, .owj-detail-page *::before, .owj-detail-page *::after {
  box-sizing: border-box;
}
.owj-detail-page :where(a, button, summary):focus-visible {
  outline: 3px solid rgba(102,48,141,.28);
  outline-offset: 3px;
}
.owj-detail-page :where(button, a) { -webkit-tap-highlight-color: transparent; }
.owj-detail-page a { color: inherit; }
.owj-detail-page button { font: inherit; }
.owj-detail-page .saved-detail-main {
  width: min(100%, 1360px);
  min-width: 0;
  margin-inline: auto;
  padding: 24px clamp(16px, 3vw, 36px) 88px;
}
.owj-detail-page .saved-detail-breadcrumb {
  display: flex;
  align-items: center;
  gap: 9px;
  overflow: auto hidden;
  min-height: 44px;
  margin: 0 0 16px;
  color: ${p.textMuted};
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  scrollbar-width: none;
}
.owj-detail-page .saved-detail-breadcrumb::-webkit-scrollbar { display: none; }
.owj-detail-page .saved-detail-breadcrumb a {
  display: inline-flex;
  align-items: center;
  padding: 8px 0;
  text-decoration: none;
  color: ${p.textSec};
  transition: color .18s ease;
}
.owj-detail-page .saved-detail-breadcrumb a:hover { color: ${p.primary}; }
.owj-detail-page a.saved-source-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 12px;
  background: ${p.primaryBg};
  color: ${p.primary};
  font-size: 14px;
  font-weight: 700;
  text-underline-offset: 4px;
}
.owj-detail-page a.saved-source-link:hover { text-decoration: underline; }
.owj-detail-page .saved-detail-breadcrumb span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  color: ${p.text};
}
.owj-detail-page .saved-detail-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 365px);
  gap: clamp(20px, 3vw, 40px);
  align-items: start;
  padding: clamp(22px, 3vw, 38px);
  margin: 0 0 20px;
  background: ${p.surface};
  border: 1px solid ${p.border};
  border-radius: 24px;
  box-shadow: ${p.shadow};
  overflow: hidden;
}
.owj-detail-page .saved-detail-hero::before {
  content: '';
  position: absolute;
  right: 0;
  top: 27px;
  bottom: 27px;
  width: 3px;
  border-radius: 4px 0 0 4px;
  background: ${p.primary};
}
.owj-detail-page .saved-detail-hero > div { min-width: 0; }
.owj-detail-page .saved-detail-hero .catalog-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 17px;
}
.owj-detail-page .status-pill, .owj-detail-page .score-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 6px 11px;
  border: 1px solid ${p.borderMed};
  border-radius: 999px;
  background: ${p.raised};
  color: ${p.textSec};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.65;
  white-space: normal;
  overflow-wrap: anywhere;
}
.owj-detail-page .status-pill--active {
  background: ${p.secondaryBg};
  color: ${p.secondaryDark};
  border-color: ${p.secondaryBg2};
}
.owj-detail-page .score-tag {
  background: ${p.primaryBg};
  color: ${p.primary};
  border-color: ${p.primaryBg2};
}
.owj-detail-page .score-tag--strong-value {
  background: ${p.greenBg}; color: ${p.green}; border-color: ${p.greenBg2};
}
.owj-detail-page .score-tag--fair,
.owj-detail-page .score-tag--weak-value {
  background: ${p.orangeBg}; color: ${p.orange}; border-color: ${p.orangeBg2};
}
.owj-detail-page .score-tag--scenario {
  background: ${p.raised}; color: ${p.textSec}; border-color: ${p.border};
}
.owj-detail-page .saved-detail-hero h1 {
  max-width: 760px;
  margin: 0 0 13px;
  color: ${p.text};
  font-size: clamp(23px, 3vw, 35px);
  font-weight: 900;
  letter-spacing: -.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-description__text {
  margin: 0;
  max-width: 750px;
  color: ${p.textSec};
  font-size: 13px;
  line-height: 2.15;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-description__text--collapsed {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}
.owj-detail-page .saved-description__toggle {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  margin-top: 4px;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: ${p.primary};
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.owj-detail-page .saved-description__toggle:hover { text-decoration: underline; }
.owj-detail-page .saved-detail-highlights {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 22px;
  padding-top: 17px;
  border-top: 1px solid ${p.border};
}
.owj-detail-page .saved-detail-highlights > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px;
  background: ${p.raised};
  border: 1px solid ${p.border};
  border-radius: 12px;
  font-size: 12px;
  color: ${p.textSec};
}
.owj-detail-page .saved-detail-highlights strong {
  font-size: 13px; color: ${p.text}; font-weight: 800;
}
.owj-detail-page .saved-detail-price {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 11px;
  align-self: stretch;
  padding: 24px 21px;
  border-radius: 20px;
  background: ${p.raised};
  border: 1px solid ${p.borderMed};
}
.owj-detail-page .saved-detail-price > span {
  color: ${p.textMuted}; font-size: 12px; font-weight: 650;
}
.owj-detail-page .saved-detail-price > strong {
  color: ${p.text};
  font-size: clamp(25px, 2.3vw, 31px);
  font-weight: 900;
  line-height: 1.65;
  letter-spacing: -.55px;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-detail-price > small {
  color: ${p.textSec};
  font-size: 12px;
  line-height: 1.9;
  padding-bottom: 19px;
  margin-bottom: 6px;
  border-bottom: 1px solid ${p.borderMed};
}
.owj-detail-page .saved-detail-price > button {
  margin-top: 0;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-height: 48px;
  width: 100%;
  padding: 11px 13px;
  gap: 9px;
  border-radius: 12px;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
  transition: background .18s ease, border-color .18s ease;
  background: ${p.surface};
  border: 1px solid ${p.borderLight};
  color: ${p.text};
}
.owj-detail-page .saved-detail-price > button:hover:not(:disabled) { background: ${p.surfaceHover}; }
.owj-detail-page :where(.saved-detail-price button, .nearby-refresh):disabled {
  opacity: .58; cursor: not-allowed;
}
.owj-detail-page .saved-refetch-status {
  order: 2;
  margin: 0;
  color: ${p.textSec};
  font-size: 12px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-refetch-status:empty { display: none; }
.owj-detail-page .saved-detail-jumps {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 22px;
  padding: 2px 0 6px;
  overflow: auto hidden;
  scrollbar-width: none;
  white-space: nowrap;
}
.owj-detail-page .saved-detail-jumps::-webkit-scrollbar { display: none; }
.owj-detail-page .saved-detail-jumps a {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-height: 41px;
  flex: none;
  padding: 8px 17px;
  border-radius: 12px;
  border: 1px solid ${p.borderMed};
  background: ${p.surface};
  color: ${p.textSec};
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  transition: color .18s ease, background .18s ease, border-color .18s ease;
}
.owj-detail-page .saved-detail-jumps a:hover,
.owj-detail-page .saved-detail-jumps a:focus-visible {
  border-color: ${p.primaryBg2};
  background: ${p.primaryBg};
  color: ${p.primary};
}
.owj-detail-page .saved-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  gap: 19px;
  min-width: 0;
}
.owj-detail-page .saved-panel {
  display: block;
  position: relative;
  min-width: 0;
  padding: clamp(19px, 2.3vw, 27px);
  background: ${p.surface};
  border: 1px solid ${p.border};
  border-radius: 21px;
  box-shadow: ${p.shadow};
  scroll-margin-top: 100px;
}
.owj-detail-page .saved-panel--wide,
.owj-detail-page .saved-panel--map {
  grid-column: 1 / -1;
}
.owj-detail-page .saved-panel h2 {
  margin: 0 0 15px;
  color: ${p.text};
  font-size: clamp(16px, 1.7vw, 19px);
  font-weight: 850;
  line-height: 1.65;
}
.owj-detail-page .saved-panel > p,
.owj-detail-page .saved-panel__head p {
  margin: 5px 0 0;
  color: ${p.textSec};
  font-size: 12px;
  line-height: 1.95;
}
.owj-detail-page .saved-panel__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 22px;
  margin-bottom: 21px;
}
.owj-detail-page .saved-panel__head > div { min-width: 0; }
.owj-detail-page .saved-panel__head h2 { margin: 0 0 5px; }
.owj-detail-page .score-detail-panel {
  background: linear-gradient(180deg, #fff 0%, #fff 75%, #fefcff 100%);
  border-color: ${p.primaryBg2};
}
.owj-detail-page .score-final {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 3px;
  flex: none;
  min-width: 122px;
  padding: 10px 15px 12px;
  border-radius: 16px;
  border: 1px solid ${p.primaryBg2};
  background: ${p.primaryBg};
  color: ${p.primary};
  font-size: 31px;
  font-weight: 900;
  line-height: 1.4;
  text-align: center;
}
.owj-detail-page .score-final small {
  color: ${p.primary};
  font-size: 10px;
  font-weight: 750;
  line-height: 1.6;
  text-align: center;
}
.owj-detail-page .score-final--strong-value {
  color: ${p.green}; border-color: ${p.greenBg2}; background: ${p.greenBg};
}
.owj-detail-page .score-final--strong-value small { color: ${p.green}; }
.owj-detail-page .score-final--weak-value {
  color: ${p.red}; border-color: ${p.redBg2}; background: ${p.redBg};
}
.owj-detail-page .score-final--weak-value small { color: ${p.red}; }
.owj-detail-page .score-component-grid,
.owj-detail-page .score-valuation-grid,
.owj-detail-page .saved-facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
}
.owj-detail-page .score-component-grid > div,
.owj-detail-page .score-valuation-grid > div,
.owj-detail-page .saved-facts > div {
  min-width: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding: 15px 14px;
  background: ${p.raised};
  border: 1px solid ${p.border};
  border-radius: 13px;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dt,
.owj-detail-page .saved-stack dt {
  margin: 0;
  color: ${p.textMuted};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dd,
.owj-detail-page .saved-stack dd {
  margin: 0;
  color: ${p.text};
  font-size: 15px;
  font-weight: 800;
  line-height: 1.75;
  overflow-wrap: anywhere;
}
.owj-detail-page .score-equation {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  max-width: 100%;
  min-height: 71px;
  padding: 16px;
  margin: 19px 0;
  border-radius: 15px;
  background: ${p.primaryBg};
  border: 1px dashed ${p.primaryBg2};
  color: ${p.textSec};
  overflow-x: auto;
  scrollbar-width: thin;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.owj-detail-page .score-equation span {
  color: ${p.text}; font-size: 16px; font-weight: 800; background:white;
}
.owj-detail-page .score-equation b { color: ${p.textMuted}; font-size: 17px; }
.owj-detail-page .score-equation strong {
  color: ${p.primary}; font-size: 20px; font-weight: 900;
}
.owj-detail-page .score-valuation-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.owj-detail-page .score-valuation-grid > div { background: ${p.surface}; border-color: ${p.borderMed}; }
.owj-detail-page .score-explanations {
  display: grid;
  gap: 9px;
  list-style: none;
  margin: 19px 0 0;
  padding: 0;
}
.owj-detail-page .score-explanations li {
  position: relative;
  padding: 11px 27px 11px 12px;
  border-radius: 12px;
  background: ${p.raised};
  color: ${p.textSec};
  font-size: 12px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}
.owj-detail-page .score-explanations li::before {
  content: '•';
  position: absolute;
  top: 10px;
  right: 12px;
  color: ${p.secondaryDark};
  font-weight: 900;
}
.owj-detail-page .comparable-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0,1fr));
  gap: 12px;
}
.owj-detail-page .comparable-list article {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px 14px;
  align-content: start;
  padding: 18px;
  border-radius: 16px;
  background: #fff;
  border: 1px solid #d8e4dd;
  box-shadow: 0 3px 14px #102e280a;
  min-width: 0;
}
.owj-detail-page .comparable-identity {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}
.owj-detail-page .comparable-price {
  grid-column: 1/-1;
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px 12px;
  border-top: 1px solid #dde8e2;
  padding-top: 9px;
}
.owj-detail-page .comparable-list article > .owj-assignment,
.owj-detail-page .comparable-list article > .owj-assignment-retry { grid-column: 1/-1; }
.owj-detail-page .comparable-identity > span {
  color: #47675b; font-size: 12px; font-weight: 650;
}
.owj-detail-page .comparable-identity > a {
  color: #1b342b; font-size: 16px; font-weight: 800;
  line-height: 1.8; text-decoration: none;
  overflow-wrap: anywhere;
}
.owj-detail-page .comparable-identity > a:hover { color: #14604c; text-decoration: underline; }
.owj-detail-page .comparable-identity > a:focus-visible { outline: 2px solid #14745f; outline-offset: 2px; }
.owj-detail-page .comparable-list article small {
  color: #50675d; font-size: 12px; line-height: 1.8;
}
.owj-detail-page .comparable-price strong {
  color: #154c40; font-size: 16px; font-weight: 850;
}
.owj-detail-page .comparable-similarity {
  align-self: start;
  display: inline-flex;
  padding: 4px 10px;
  border: 1px solid #d1e6d9;
  background: #eaf4ed;
  color: #22553c;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
}
.owj-detail-page .saved-panel--map .saved-panel__head { align-items: center; }
.owj-detail-page .nearby-refresh {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-height: 43px;
  flex: none;
  padding: 9px 16px;
  border: 1px solid ${p.borderLight};
  background: ${p.surface};
  color: ${p.text};
  border-radius: 11px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
  transition: background .18s ease;
}
.owj-detail-page .nearby-refresh:hover:not(:disabled) { background: ${p.raised}; }
.owj-detail-page .saved-panel--map > div:not(.saved-panel__head):not(.nearby-place-list) {
  min-width: 0;
  border-radius: 15px;
}
.owj-detail-page .nearby-place-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0,1fr));
  gap: 10px;
  margin-top: 16px;
}
.owj-detail-page .nearby-place-list article {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  border: 1px solid ${p.border};
  background: ${p.raised};
  border-radius: 13px;
}
.owj-detail-page .nearby-place-list article > span {
  flex: none;
  display: grid;
  place-items: center;
  min-width: 53px;
  min-height: 38px;
  padding: 7px 10px;
  color: ${p.secondaryDark};
  background: ${p.secondaryBg};
  border-radius: 10px;
  font-size: 11px;
  font-weight: 750;
}
.owj-detail-page .nearby-place-list article > div {
  display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 4px;
}
.owj-detail-page .nearby-place-list article strong {
  color: ${p.text}; font-size: 12px; font-weight: 800; line-height: 1.7;
}
.owj-detail-page .nearby-place-list article small {
  color: ${p.textMuted}; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere;
}
.owj-detail-page .nearby-place-list article b {
  display: flex; flex-direction: column; align-items: flex-end; gap: 3px;
  color: ${p.text}; flex: none; font-size: 12px; font-weight: 800;
  white-space: nowrap;
}
.owj-detail-page .nearby-place-list article b small {
  color: ${p.secondaryDark}; font-size: 10px; font-weight: 750;
}
.owj-detail-page .nearby-place-list > p {
  grid-column: 1/-1;
  margin: 0;
  color: ${p.textMuted};
  padding: 15px;
  border-radius: 13px;
  background: ${p.raised};
  font-size: 12px;
  line-height: 2;
}
.owj-detail-page .saved-stack {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0;
  margin: 0;
}
.owj-detail-page .saved-stack > div {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid ${p.border};
}
.owj-detail-page .saved-stack > div:last-child { border-bottom: none; }
.owj-detail-page .saved-stack dd { text-align: left; max-width: 67%; }
.owj-detail-page .saved-panel--facts,
.owj-detail-page .saved-panel--facts .saved-stack,
.owj-detail-page .saved-panel--facts .saved-stack > div {
  background: #fff;
}
.owj-detail-page .saved-panel--facts h2,
.owj-detail-page .saved-panel--facts dt,
.owj-detail-page .saved-panel--facts dd {
  color: #000;
}
.owj-detail-page .saved-advertiser {
  display: inline-flex;
  align-items: center;
  min-height: 39px;
  padding: 8px 13px;
  background: ${p.secondaryBg};
  color: ${p.secondaryDark};
  border: 1px solid ${p.secondaryBg2};
  border-radius: 11px;
  font-size: 13px;
  font-weight: 850;
}
.owj-detail-page .saved-amenities {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}
.owj-detail-page .saved-amenity {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 39px;
  padding: 8px 12px;
  border: 1px solid ${p.borderMed};
  border-radius: 11px;
  background: ${p.raised};
  color: ${p.textSec};
  font-size: 12px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page .saved-amenity::before {
  content: '•'; font-size: 14px; font-weight: 900; line-height: 1;
}
.owj-detail-page .saved-amenity--yes {
  color: ${p.green}; background: ${p.greenBg}; border-color: ${p.greenBg2};
}
.owj-detail-page .saved-amenity--yes::before { content: '✓'; }
.owj-detail-page .saved-amenity--no {
  color: ${p.textMuted}; background: ${p.raised}; border-color: ${p.border};
}
.owj-detail-page .saved-amenity--no::before { content: '−'; }
.owj-detail-page .saved-amenity--unknown::before { content: none; }
.owj-detail-page .coverage-meter {
  display: block;
  height: 9px;
  width: 100%;
  margin: 8px 0 17px;
  overflow: hidden;
  background: ${p.borderLight};
  border-radius: 999px;
}
.owj-detail-page .coverage-meter > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: ${p.secondary};
  transition: width .5s ease;
}
.owj-detail-page .saved-panel > strong:not(.saved-advertiser) {
  color: ${p.text}; font-size: 26px; font-weight: 900;
}
.owj-detail-page .owj-detail-state {
  display: grid;
  place-items: center;
  min-height: min(67vh, 650px);
  margin: 20px 0;
  padding: 28px 16px;
  border: 1px solid ${p.border};
  border-radius: 22px;
  background: ${p.surface};
  box-shadow: ${p.shadow};
  text-align: center;
}
.owj-detail-page .owj-detail-state > div { max-width: 450px; }
.owj-detail-page .owj-detail-state__icon {
  display: grid;
  place-items: center;
  margin: 0 auto 18px;
  width: 66px;
  height: 66px;
  border-radius: 20px;
  background: ${p.primaryBg};
  color: ${p.primary};
}
.owj-detail-page .owj-detail-state--error .owj-detail-state__icon {
  background: ${p.redBg}; color: ${p.red};
}
.owj-detail-page .owj-detail-state h1 {
  font-size: 21px;
  line-height: 1.7;
  margin: 0 0 8px;
  font-weight: 900;
  color: ${p.text};
}
.owj-detail-page .owj-detail-state p {
  color: ${p.textSec};
  margin: 0 0 20px;
  font-size: 13px;
  line-height: 2;
  overflow-wrap: anywhere;
}
.owj-detail-page .owj-detail-state a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 19px;
  border-radius: 12px;
  border: 1px solid ${p.primaryBg2};
  background: ${p.primaryBg};
  color: ${p.primary};
  font-size: 12px;
  font-weight: 800;
  text-decoration: none;
}
.owj-detail-page .saved-detail-main > .owj-assignment {
  padding: 12px 16px;
  margin: 0 0 14px;
  background: ${p.surface};
  border: 1px solid ${p.border};
  border-radius: 16px;
}
.owj-detail-page .saved-detail-main > .listing-evidence { margin-bottom: 16px; }
.owj-detail-page .saved-detail-price:not(:has(button)) > small {
  border-bottom: 0;
  padding-bottom: 0;
  margin-bottom: 0;
}
@media (max-width: 900px) {
  .owj-detail-page .saved-detail-hero,
  .owj-detail-page .saved-detail-grid,
  .owj-detail-page .comparable-list,
  .owj-detail-page .nearby-place-list {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  .owj-detail-page .saved-detail-main { padding-block: 8px 24px; }
  .owj-detail-page .saved-detail-breadcrumb { margin-bottom: 6px; }
  .owj-detail-page .saved-detail-hero { padding: 16px; border-radius: 18px; margin-bottom: 14px; }
  .owj-detail-page .saved-detail-hero::before { top: 16px; bottom: auto; height: 34px; }
  .owj-detail-page .saved-detail-hero .catalog-tags { margin-bottom: 8px; gap: 5px; }
  .owj-detail-page :is(.status-pill, .score-tag) { padding: 3px 8px; }
  .owj-detail-page .saved-detail-hero h1 {
    margin-bottom: 6px;
    font-size: clamp(18px, 4vw, 24px);
    line-height: 1.65;
    word-break: normal;
    text-wrap: pretty;
  }
  .owj-detail-page .saved-description__text { line-height: 1.9; }
  .owj-detail-page .saved-detail-highlights {
    margin-top: 10px;
    padding-top: 12px;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .owj-detail-page .saved-detail-highlights > span {
    display: grid;
    justify-items: center;
    justify-content: center;
    padding: 7px 2px;
    gap: 2px;
    font-size: 11px;
  }
  .owj-detail-page .saved-detail-price {
    padding: 12px;
    gap: 6px;
    border-radius: 14px;
  }
  .owj-detail-page .saved-detail-price > strong { font-size: 20px; line-height: 1.45; }
  .owj-detail-page .saved-detail-price > small { padding-bottom: 8px; margin-bottom: 4px; }
  .owj-detail-page .saved-detail-price > button {
    min-height: 44px; padding: 6px; gap: 5px; font-size: 12px;
  }
  .owj-detail-page .saved-detail-price svg { flex: none; }
  .owj-detail-page .saved-panel { padding: 15px; border-radius: 16px; }
  .owj-detail-page :is(.saved-facts, .score-component-grid, .score-valuation-grid) {
    grid-template-columns: repeat(2, minmax(0,1fr));
    gap: 8px;
  }
  .owj-detail-page :is(.saved-facts, .score-component-grid, .score-valuation-grid) > div { padding: 10px; }
  .owj-detail-page .saved-panel__head { flex-wrap: wrap; gap: 10px; }
  .owj-detail-page .score-equation { flex-wrap: wrap; gap: 6px; padding: 10px; }
  .owj-detail-page .saved-detail-main > .owj-assignment { padding: 10px 12px; }
  .owj-detail-page .saved-detail-main > .owj-assignment > :is(button, a) { flex: 1 0 auto; }
}
@media (max-width: 480px) {
  .owj-detail-page .comparable-list article { grid-template-columns: minmax(0,1fr); padding: 12px; }
  .owj-detail-page .comparable-price { align-items: flex-start; }
}
@media (max-width: 360px) {
  .owj-detail-page .saved-detail-hero, .owj-detail-page .saved-panel { padding: 12px; }
}
`;function V({label:e,value:t}){return(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`dt`,{children:e}),(0,x.jsx)(`dd`,{children:L(t??`—`)})]})}function de({description:e}){let t=(0,b.useRef)(null),[n,r]=(0,b.useState)(!1),[i,a]=(0,b.useState)(!1),o=L(e||`توضیح عمومی برای این آگهی ذخیره نشده است.`);return(0,b.useEffect)(()=>r(!1),[e]),(0,b.useLayoutEffect)(()=>{let e=t.current;if(!e)return;let n=!0,r=()=>{if(!n)return;let t=Number.parseFloat(window.getComputedStyle(e).lineHeight);a(Number.isFinite(t)&&e.scrollHeight>t*3+1)};r();let i=typeof ResizeObserver>`u`?null:new ResizeObserver(r);return i?.observe(e),window.addEventListener(`resize`,r),document.fonts?.ready.then(r),()=>{n=!1,i?.disconnect(),window.removeEventListener(`resize`,r)}},[o,n]),(0,x.jsxs)(`div`,{className:`saved-description`,children:[(0,x.jsx)(`p`,{id:`listing-description`,ref:t,className:`saved-description__text${n?``:` saved-description__text--collapsed`}`,children:o}),i&&(0,x.jsx)(`button`,{className:`saved-description__toggle`,type:`button`,"aria-expanded":n,"aria-controls":`listing-description`,onClick:()=>r(e=>!e),children:n?`نمایش کمتر`:`نمایش بیشتر`})]})}function fe({token:e}){let{catalogOnly:n,session:r,isSuperadmin:p}=t();u();let[y,S]=(0,b.useState)(null),[C,re]=(0,b.useState)(null),[w,T]=(0,b.useState)(!1),[E,D]=(0,b.useState)(``),[O,k]=(0,b.useState)(!1),[A,j]=(0,b.useState)(null),[M,N]=(0,b.useState)([]),[P,R]=(0,b.useState)(!0),[z,fe]=(0,b.useState)(null),H=A?.listing?.evidence?.comparables||[],pe=g([y?.token,...H.map(e=>e.token)]);(0,b.useEffect)(()=>{let t=new AbortController;return fetch(`/api/catalog/${encodeURIComponent(e)}`,{credentials:`same-origin`,cache:`no-store`,signal:t.signal,headers:{accept:`application/json`}}).then(e=>e.ok?e.json():Promise.reject(Error(e.status===404?`آگهی ذخیره‌شده پیدا نشد.`:`HTTP ${e.status}`))).then(n=>{t.signal.aborted||(n.token!==e&&window.history.replaceState(window.history.state,``,`/listing/`+encodeURIComponent(n.token)+window.location.hash),S(n))}).catch(e=>{e.name!==`AbortError`&&re(e.message)}),()=>t.abort()},[e]);let U=y?.token,W=y?.listingEvidence?.score?.status;(0,b.useEffect)(()=>{if(!U)return;if(W===`insufficient-data`||W===`not-scored`){R(!1),j(null),N([]);return}let e=new AbortController;return R(!0),Promise.all([fetch(`/score-details/${encodeURIComponent(U)}`,{signal:e.signal}).then(e=>e.ok?e.json():null),n?{scores:[]}:fetch(`/listings/${encodeURIComponent(U)}/scenario-scores`,{signal:e.signal}).then(e=>e.ok?e.json():{scores:[]})]).then(([e,t])=>{j(e),N(t?.scores||[])}).catch(e=>{e.name!==`AbortError`&&j(null)}).finally(()=>{e.signal.aborted||R(!1)}),()=>e.abort()},[U,W,n]);let me=async()=>{T(!0),D(``);try{let e=await fetch(`/listings/${encodeURIComponent(y.token)}/refetch`,{method:`POST`,headers:{accept:`application/json`}}),t=await e.json();if(!e.ok)throw Error(t.message||`HTTP ${e.status}`);S(t.listing),D(t.changed?`جزئیات تازه دریافت و ذخیره شد.`:`آگهی بررسی شد؛ تغییری وجود نداشت.`)}catch(e){D(`بازیابی ناموفق بود: ${e.message}`)}finally{T(!1)}},he=async()=>{k(!0),D(``);try{let e=await fetch(`/listings/${encodeURIComponent(y.token)}/nearby-places`,{method:`POST`,headers:{accept:`application/json`}}),t=await e.json();if(!e.ok)throw Error(t.message||`HTTP ${e.status}`);S(t.listing),D(`${h(t.nearbyPlaces.length)} مکان حمل‌ونقل عمومی ذخیره شد.`)}catch(e){D(`دریافت مکان‌های اطراف ناموفق بود: ${e.message}`)}finally{k(!1)}};if(!y&&!C)return(0,x.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,x.jsx)(`style`,{children:B}),(0,x.jsx)(d,{active:`listings`}),(0,x.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,x.jsx)(`section`,{className:`owj-detail-state`,role:`status`,"aria-live":`polite`,children:(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,x.jsx)(c,{name:`building`,size:29})}),(0,x.jsx)(`h1`,{children:`در حال بارگذاری جزئیات آگهی…`}),(0,x.jsx)(`p`,{children:`اطلاعات ملک، قیمت و موقعیت مکانی در حال دریافت است.`})]})})})]});if(C)return(0,x.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,x.jsx)(`style`,{children:B}),(0,x.jsx)(d,{active:`listings`}),(0,x.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,x.jsx)(`section`,{className:`owj-detail-state owj-detail-state--error`,role:`alert`,children:(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,x.jsx)(c,{name:`alert`,size:29})}),(0,x.jsx)(`h1`,{children:`جزئیات آگهی در دسترس نیست`}),(0,x.jsx)(`p`,{children:L(C)}),(0,x.jsx)(`a`,{href:`/catalog`,children:`بازگشت به فهرست آگهی‌ها`})]})})})]});let G=y.property||{},K=o(y.title),q=p?y.source?.provider:null,J=q===`divar`,ge=q===`kashano`&&/^kashano_([A-Za-z0-9_-]{1,192})$/.exec(y.token)?.[1],Y=y.pricing||{},[[_e,ve],[ye,be]]=a(y),X=A?.listing?.scores,Z=X?oe(y,{recommendation:X.recommendation,confidence:X.confidence,generatedAt:A.generatedAt}).score:y.listingEvidence?.score,Q=X&&[`available`,`stale`].includes(Z?.status)?A.listing:null,$=Q?.formula;return(0,x.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,x.jsx)(`style`,{children:B}),(0,x.jsx)(d,{active:`listings`}),(0,x.jsxs)(`main`,{className:`saved-detail-main`,id:`main-content`,tabIndex:-1,children:[(0,x.jsxs)(`nav`,{className:`saved-detail-breadcrumb`,"aria-label":`مسیر صفحه`,children:[(0,x.jsx)(`a`,{href:`/catalog`,children:`آگهی‌ها`}),(0,x.jsx)(`span`,{"aria-hidden":`true`,children:`‹`}),(0,x.jsx)(`span`,{children:L(y.neighborhood||K)})]}),(0,x.jsxs)(`header`,{className:`saved-detail-hero`,children:[(0,x.jsxs)(`div`,{children:[(0,x.jsxs)(`div`,{className:`catalog-tags`,children:[(J||q===`kashano`)&&(0,x.jsx)(`span`,{className:`status-pill`,children:J?`دیوار`:`کاشانو`}),(0,x.jsx)(`span`,{className:`status-pill status-pill--active`,children:L(F[y.advertiserType]||`نامشخص`)}),(0,x.jsx)(`span`,{className:`status-pill`,children:L(y.neighborhood||`مکان نامشخص`)}),(0,x.jsx)(`span`,{className:`status-pill`,children:le(y.publication,y.firstSeenAt)}),Q&&(0,x.jsxs)(`span`,{className:`score-tag score-tag--${Q.scores.band}`,children:[`امتیاز اصلی `,h(Q.scores.recommendation),` ·`,` `,I[Q.scores.band],Z.status===`stale`?` · تحلیل قدیمی`:``]}),Q&&M.map(e=>(0,x.jsxs)(`span`,{className:`score-tag score-tag--scenario`,children:[L(e.name),`: `,h(e.recommendation)]},e.scenarioId))]}),(0,x.jsx)(`h1`,{children:L(K)}),(0,x.jsx)(de,{description:i(y.description)},y.token),(0,x.jsxs)(`div`,{className:`saved-detail-highlights`,"aria-label":`مشخصات کلیدی ملک`,children:[(0,x.jsxs)(`span`,{children:[`متراژ `,(0,x.jsxs)(`strong`,{children:[h(G.area),` متر`]})]}),(0,x.jsxs)(`span`,{children:[`اتاق `,(0,x.jsx)(`strong`,{children:h(G.rooms)})]}),(0,x.jsxs)(`span`,{children:[`سال ساخت`,` `,(0,x.jsx)(`strong`,{children:f(G.constructionYear)})]})]})]}),(0,x.jsxs)(`aside`,{className:`saved-detail-price`,children:[(0,x.jsx)(`span`,{children:_e}),(0,x.jsx)(`strong`,{children:l(ve)}),(0,x.jsxs)(`small`,{children:[ye,` `,l(be)]}),ge&&(0,x.jsx)(`a`,{className:`saved-source-link`,href:`/kashano/${encodeURIComponent(ge)}`,children:`اطلاعات تماس و جزئیات کاشانو`}),J&&/^https:\/\/(?:www\.)?divar\.ir\/v\//i.test(y.url)&&(0,x.jsx)(`a`,{className:`saved-source-link`,href:y.url,target:`_blank`,rel:`noopener noreferrer`,children:`مشاهده در دیوار`}),J&&(0,x.jsxs)(`button`,{type:`button`,onClick:me,disabled:w,children:[(0,x.jsx)(c,{name:`refresh`,size:16}),w?`در حال دریافت…`:`دریافت دوباره جزئیات`]}),(0,x.jsx)(`p`,{className:`saved-refetch-status`,"aria-live":`polite`,children:L(E)})]})]}),J&&(0,x.jsx)(b.Suspense,{fallback:(0,x.jsx)(`p`,{role:`status`,children:`در حال بارگذاری بخش تماس…`}),children:(0,x.jsx)(se,{token:y.token},`${r?.subject}:${y.token}`)}),(0,x.jsx)(_,{token:y.token,assignments:pe,removed:y.lifecycle?.status===`removed`}),(0,x.jsx)(te,{evidence:y.listingEvidence}),!P&&!Q&&(0,x.jsx)(`p`,{role:`status`,children:Z?.status===`insufficient-data`?`داده کافی برای محاسبه امتیاز این فایل وجود ندارد.`:Z?.status===`not-scored`?`هنوز برای این فایل امتیازی تولید نشده است.`:`اطلاعات امتیاز فعلاً در دسترس نیست.`}),Q&&Z.status===`stale`&&(0,x.jsx)(`p`,{role:`status`,children:`این امتیاز مربوط به تحلیل قدیمی است یا اطلاعات فایل پس از تحلیل تغییر کرده؛ پیش از تصمیم‌گیری دوباره بررسی کنید.`}),(0,x.jsx)(ae,{listing:y,scoreDetail:Q?A:null,scoreLoading:P}),(0,x.jsx)(ee,{images:y.images,title:K},y.token),(0,x.jsxs)(`nav`,{className:`saved-detail-jumps`,"aria-label":`دسترسی سریع به بخش‌های آگهی`,children:[(0,x.jsx)(`a`,{href:`#owj-specs`,children:`مشخصات ملک`}),(0,x.jsx)(`a`,{href:`#owj-pricing`,children:`قیمت‌گذاری`}),(0,x.jsx)(`a`,{href:`#owj-amenities`,children:`امکانات`}),(0,x.jsx)(`a`,{href:`#owj-map`,children:`موقعیت روی نقشه`}),Q&&(0,x.jsx)(`a`,{href:`#owj-score`,children:`تحلیل امتیاز`}),Q&&(0,x.jsx)(`a`,{href:`#owj-comparables`,children:`خانه‌های مشابه`}),z>0&&(0,x.jsxs)(`a`,{href:`#owj-matches`,children:[`خریداران من (`,h(z),`)`]})]}),(0,x.jsxs)(`div`,{className:`saved-detail-grid`,children:[Q&&(0,x.jsxs)(`section`,{id:`owj-score`,className:`saved-panel saved-panel--wide score-detail-panel`,children:[(0,x.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`h2`,{children:`امتیاز، محاسبه و نتیجه نهایی`}),(0,x.jsxs)(`p`,{children:[`نسخه `,L(A.scoringVersion),` · رتبه`,` `,h(A.population.rank),` از`,` `,h(A.population.total)]})]}),(0,x.jsxs)(`strong`,{className:`score-final score-final--${Q.scores.band}`,children:[h(Q.scores.recommendation),(0,x.jsx)(`small`,{children:I[Q.scores.band]})]})]}),(0,x.jsxs)(`div`,{className:`score-component-grid`,children:[(0,x.jsx)(V,{label:`ارزش قیمت ترکیبی`,value:h(Q.scores.dealValue)}),(0,x.jsx)(V,{label:`مقایسه با مدل`,value:h(Q.scores.modelValue)}),(0,x.jsx)(V,{label:`آگهی‌های مشابه`,value:h(Q.scores.nearbyValue)}),(0,x.jsx)(V,{label:`جایگاه محلی`,value:h(Q.scores.localPosition)}),(0,x.jsx)(V,{label:`اعتماد داده`,value:h(Q.scores.confidence)}),(0,x.jsx)(V,{label:`ریسک`,value:h(Q.scores.risk)}),(0,x.jsx)(V,{label:`کیفیت ملک`,value:h(Q.scores.propertyQuality)}),(0,x.jsx)(V,{label:`کیفیت داده`,value:h(Q.scores.dataQuality)})]}),Number.isFinite($?.appliedConfidenceGate)&&Number.isFinite($?.appliedRiskGate)&&(0,x.jsxs)(`div`,{className:`score-equation`,dir:`ltr`,children:[(0,x.jsx)(`span`,{children:h(Q.scores.dealValue)}),(0,x.jsx)(`b`,{children:`×`}),(0,x.jsx)(`span`,{children:L($.appliedConfidenceGate.toFixed(3))}),(0,x.jsx)(`b`,{children:`×`}),(0,x.jsx)(`span`,{children:L($.appliedRiskGate.toFixed(3))}),(0,x.jsx)(`b`,{children:`=`}),(0,x.jsx)(`strong`,{children:h(Q.scores.recommendation)})]}),(0,x.jsxs)(`div`,{className:`score-valuation-grid`,children:[(0,x.jsx)(V,{label:`قیمت برآوردی`,value:l(Q.valuation?.predictedPrice)}),(0,x.jsx)(V,{label:`بازه پایین برآورد`,value:l(Q.valuation?.predictionRangeLow)}),(0,x.jsx)(V,{label:`بازه بالای برآورد`,value:l(Q.valuation?.predictionRangeHigh)}),(0,x.jsx)(V,{label:`اختلاف قیمت آگهی با برآورد`,value:l(Q.valuation?.askingVsPrediction)})]}),!!Q.explanations?.length&&(0,x.jsx)(`ul`,{className:`score-explanations`,children:Q.explanations.map(e=>(0,x.jsx)(`li`,{children:L(ne(e))},e))})]}),Q&&!H.length&&(0,x.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,x.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,x.jsx)(`p`,{children:`برای این آگهی مقایسه مشابه کافی در خروجی فعلی وجود ندارد.`})]}),!!H.length&&(0,x.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,x.jsx)(`div`,{className:`saved-panel__head`,children:(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,x.jsxs)(`p`,{children:[h(H.length),` آگهی نزدیک و مشابه که در برآورد این ملک استفاده شده‌اند.`]})]})}),(0,x.jsx)(`div`,{className:`comparable-list`,children:H.map(e=>(0,x.jsxs)(`article`,{children:[(0,x.jsxs)(`div`,{className:`comparable-identity`,children:[(0,x.jsx)(`span`,{children:L(e.neighborhood)}),(0,x.jsx)(`a`,{href:`/listing/${encodeURIComponent(e.token)}`,children:L(o(e.title))}),(0,x.jsxs)(`small`,{children:[h(e.area),` متر ·`,` `,h(e.rooms),` اتاق · فاصله`,` `,h(e.distanceMeters),` متر`]})]}),(0,x.jsxs)(`b`,{className:`comparable-similarity`,children:[`شباهت `,h(e.similarity),`٪`]}),(0,x.jsxs)(`div`,{className:`comparable-price`,children:[(0,x.jsx)(`strong`,{children:l(e.askingPrice)}),(0,x.jsxs)(`small`,{children:[`هر متر `,l(e.askingPricePerMeter)]})]}),(0,x.jsx)(_,{token:e.token,assignments:pe})]},e.token))})]}),(0,x.jsxs)(`section`,{id:`owj-map`,className:`saved-panel saved-panel--map`,children:[(0,x.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`h2`,{children:`موقعیت و حمل‌ونقل عمومی`}),(0,x.jsx)(`p`,{children:`مختصات عمومی آگهی ممکن است تقریبی باشد.`})]}),J&&(0,x.jsx)(`button`,{className:`nearby-refresh`,type:`button`,onClick:he,disabled:O,children:O?`در حال جستجو…`:`به‌روزرسانی مکان‌های اطراف`})]}),(0,x.jsx)(ie,{coordinates:y.coordinates,places:y.nearbyPlaces||[]}),(0,x.jsxs)(`div`,{className:`nearby-place-list`,children:[(y.nearbyPlaces||[]).map(e=>{let t=ue(e);return(0,x.jsxs)(`article`,{children:[(0,x.jsx)(`span`,{children:e.category===`metro-station`?`مترو`:`اتوبوس`}),(0,x.jsxs)(`div`,{children:[(0,x.jsx)(`strong`,{children:L(e.title)}),(0,x.jsx)(`small`,{children:e.routeMode===`pedestrian`?`مسیر پیاده محاسبه‌شده توسط نشان`:`فاصله برآوردی سرویس مکان‌های نزدیک نشان`})]}),(0,x.jsxs)(`b`,{children:[t.distance,t.duration&&(0,x.jsx)(`small`,{children:t.duration})]})]},e.poiHash||`${e.category}-${e.title}-${e.distanceMeters}`)}),!y.nearbyPlaces?.length&&(0,x.jsx)(`p`,{children:`هنوز مکان عمومی اطراف این ملک دریافت نشده است.`})]})]}),(0,x.jsxs)(`section`,{id:`owj-specs`,className:`saved-panel saved-panel--wide`,children:[(0,x.jsx)(`h2`,{children:`مشخصات ملک`}),(0,x.jsxs)(`dl`,{className:`saved-facts`,children:[(0,x.jsx)(V,{label:`متراژ`,value:G.area==null?`—`:`${h(G.area)} متر`}),(0,x.jsx)(V,{label:`اتاق`,value:h(G.rooms)}),(0,x.jsx)(V,{label:`سال ساخت`,value:f(G.constructionYear)}),(0,x.jsx)(V,{label:`طبقه`,value:h(G.floor)}),(0,x.jsx)(V,{label:`تعداد طبقات`,value:h(G.totalFloors)}),(0,x.jsx)(V,{label:`واحد در طبقه`,value:h(G.unitsPerFloor)}),Object.entries(y.propertyDetails||{}).map(([e,t])=>(0,x.jsx)(V,{label:ce[e]||e,value:t},e))]})]}),(0,x.jsxs)(`section`,{id:`owj-pricing`,className:`saved-panel saved-panel--facts`,children:[(0,x.jsx)(`h2`,{children:`قیمت‌گذاری`}),(0,x.jsxs)(`dl`,{className:`saved-stack`,children:[(0,x.jsx)(V,{label:`قیمت کل`,value:l(Y.price)}),(0,x.jsx)(V,{label:`قیمت هر متر`,value:l(Y.pricePerMeter)}),(0,x.jsx)(V,{label:`ودیعه`,value:l(Y.deposit)}),(0,x.jsx)(V,{label:`اجاره`,value:l(Y.rent)})]})]}),(0,x.jsxs)(`section`,{className:`saved-panel`,children:[(0,x.jsx)(`h2`,{children:`نوع آگهی‌دهنده`}),(0,x.jsx)(`strong`,{className:`saved-advertiser`,children:L(F[y.advertiserType]||`نامشخص`)}),(0,x.jsx)(`p`,{children:`نوع آگهی‌دهنده از روی برچسب و متن آگهی تشخیص داده می‌شود. عبارت‌هایی مثل «املاک تماس نگیرد» به‌تنهایی نشانهٔ مشاور بودن نیستند.`})]}),(0,x.jsxs)(`section`,{id:`owj-amenities`,className:`saved-panel saved-panel--wide`,children:[(0,x.jsx)(`h2`,{children:`امکانات`}),(0,x.jsx)(`div`,{className:`saved-amenities`,children:Object.entries(y.amenities||{}).map(([e,t])=>(0,x.jsxs)(`span`,{className:`saved-amenity saved-amenity--${t===!0?`yes`:t===!1?`no`:`unknown`}`,children:[L(s[e]||e),`:`,` `,t===!0?`دارد`:t===!1?`ندارد`:`نامشخص`]},e))})]}),(0,x.jsxs)(`section`,{className:`saved-panel saved-panel--facts${p&&y.extraction?``:` saved-panel--wide`}`,children:[(0,x.jsx)(`h2`,{children:`موقعیت ملک`}),(0,x.jsxs)(`dl`,{className:`saved-stack`,children:[(0,x.jsx)(V,{label:`شهر`,value:y.city}),(0,x.jsx)(V,{label:`محله`,value:y.neighborhood}),(0,x.jsx)(V,{label:`دقت مختصات`,value:y.coordinates?.accuracy}),p&&y.extraction?.source&&(0,x.jsx)(V,{label:`منبع استخراج`,value:y.extraction.source})]})]}),p&&y.extraction&&(0,x.jsxs)(`section`,{className:`saved-panel`,children:[(0,x.jsx)(`h2`,{children:`پوشش استخراج`}),(0,x.jsx)(`div`,{className:`coverage-meter`,children:(0,x.jsx)(`span`,{style:{width:`${y.extraction?.coveragePercent||0}%`}})}),(0,x.jsxs)(`strong`,{children:[h(y.extraction?.coveragePercent||0),`٪`]}),(0,x.jsxs)(`p`,{children:[h(y.extraction?.presentFields?.length||0),` `,`فیلد کلیدی موجود است.`]})]}),!!y.attributes?.length&&(0,x.jsxs)(`section`,{className:`saved-panel saved-panel--wide`,children:[(0,x.jsx)(`h2`,{children:`ویژگی‌های ساختاریافته`}),(0,x.jsx)(`dl`,{className:`saved-facts`,children:y.attributes.map(e=>(0,x.jsx)(V,{label:e.label,value:e.value},`${e.key}-${e.label}`))})]}),!n&&r?.subject&&(0,x.jsx)(v,{token:y.token,onCount:fe},`${r.subject}:${y.token}`)]})]}),(0,x.jsx)(m,{})]})}export{fe as default};