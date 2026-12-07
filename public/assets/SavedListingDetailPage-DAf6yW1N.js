import{a as e,r as t,t as n}from"./index-DrpfWCmS.js";import{a as r,c as i,f as a,l as o,n as s,p as c,s as l,t as u}from"./shared-vHyFQ38Q.js";import{n as d,t as f}from"./ListingAssignment-Bhmoi-Qt.js";import{r as p,t as m}from"./listingLabels-PK19Am7l.js";var h=e(),g=t(),_=`https://static.neshan.org/sdk/maplibre/styles/light.json`,v;function y(){return v||=n(()=>import(`./neshan-maplibre-sdk-CW35iM0t.js`).then(e=>e.default),[]),v}function b(e){return Number.isFinite(e?.latitude)&&Number.isFinite(e?.longitude)}function x(e,t){let n=document.createElement(`button`);return n.type=`button`,n.className=`neshan-place-marker neshan-place-marker--${e}`,n.textContent=e===`property`?`ملک`:e===`metro`?`م`:`ا`,n.setAttribute(`aria-label`,t),n.title=t,n}function S(e,t){let n=document.createElement(`div`);n.className=`neshan-map-popup`;let r=document.createElement(`strong`);r.textContent=e;let i=document.createElement(`span`);return i.textContent=t,n.append(r,i),n}function C(e){if(Number.isFinite(e.routeDurationSeconds)){let t=Math.max(1,Math.round(e.routeDurationSeconds/60));return`${o(e.routeDistanceMeters)} متر · ${o(t)} دقیقه پیاده`}return`${o(e.distanceMeters)} متر`}function w({coordinates:e,places:t=[]}){let n=(0,h.useRef)(null),r=(0,h.useRef)(null),i=(0,h.useRef)(null),[a,o]=(0,h.useState)(!1),[s,c]=(0,h.useState)(`idle`),[l,u]=(0,h.useState)(``);return(0,h.useEffect)(()=>{if(!b(e)||a||!n.current||!(`IntersectionObserver`in window))return;let t=new IntersectionObserver(e=>{e.some(e=>e.isIntersecting)&&(o(!0),t.disconnect())},{rootMargin:`320px 0px`});return t.observe(n.current),()=>t.disconnect()},[e?.latitude,e?.longitude,a]),(0,h.useEffect)(()=>{if(!b(e)||!a)return;let n=new AbortController,o=!1;return c(`loading`),u(``),Promise.all([y(),fetch(`/map-config`,{signal:n.signal,headers:{accept:`application/json`}}).then(async e=>{let t=await e.json();if(!e.ok)throw Error(`HTTP ${e.status}`);return t})]).then(([n,a])=>{if(o||!r.current)return;if(!a.key)throw Error(`کلید عمومی نقشه نشان تنظیم نشده است.`);i.current?.remove();let s=[e.longitude,e.latitude],l=new n.Map({container:r.current,style:_,center:s,zoom:15,minZoom:2,maxZoom:21,trackResize:!0,apiKey:a.key,logoPosition:`bottom-left`,copyRightPosition:`bottom-right`});l.addControl(new n.NavigationControl({showCompass:!1}),`top-left`);let d=new n.LngLatBounds(s,s),f=new n.Popup({offset:22}).setDOMContent(S(`موقعیت تقریبی ملک`,`مختصات عمومی ذخیره‌شده برای آگهی`));new n.Marker({element:x(`property`,`موقعیت تقریبی ملک`),anchor:`bottom`}).setLngLat(s).setPopup(f).addTo(l);for(let e of t.filter(e=>b(e.coordinates))){let t=e.category===`metro-station`?`metro`:`bus`,r=[e.coordinates.longitude,e.coordinates.latitude],i=`${e.title}، ${C(e)}`;new n.Marker({element:x(t,i),anchor:`bottom`}).setLngLat(r).setPopup(new n.Popup({offset:18}).setDOMContent(S(e.title,C(e)))).addTo(l),d.extend(r)}t.some(e=>b(e.coordinates))&&l.fitBounds(d,{padding:54,maxZoom:16,duration:0}),l.once(`load`,()=>{o||c(`ready`)}),l.on(`error`,e=>{!o&&e?.error&&u(`بخشی از داده‌های نقشه نشان بارگذاری نشد.`)}),i.current=l}).catch(e=>{!o&&e.name!==`AbortError`&&(c(`error`),u(e.message))}),()=>{o=!0,n.abort(),i.current?.remove(),i.current=null}},[e?.latitude,e?.longitude,t,a]),b(e)?(0,g.jsx)(`div`,{className:`listing-map-shell`,ref:n,children:a?(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`div`,{className:`listing-map`,ref:r,"aria-label":`نقشه موقعیت تقریبی ملک، مترو و ایستگاه اتوبوس`}),s===`loading`&&(0,g.jsx)(`p`,{className:`listing-map-loading`,role:`status`,children:`در حال بارگذاری نقشه نشان…`}),l&&(0,g.jsx)(`p`,{className:`listing-map-error`,role:`alert`,children:l}),(0,g.jsxs)(`div`,{className:`listing-map-legend`,"aria-label":`راهنمای نشانگرهای نقشه`,children:[(0,g.jsxs)(`span`,{children:[(0,g.jsx)(`i`,{className:`legend-property`}),`ملک`]}),(0,g.jsxs)(`span`,{children:[(0,g.jsx)(`i`,{className:`legend-metro`}),`مترو`]}),(0,g.jsxs)(`span`,{children:[(0,g.jsx)(`i`,{className:`legend-bus`}),`اتوبوس`]})]})]}):(0,g.jsxs)(`div`,{className:`listing-map-deferred`,"aria-label":`پیش‌نمایش نقشه موقعیت تقریبی ملک`,children:[(0,g.jsx)(`span`,{"aria-hidden":`true`,children:`⌖`}),(0,g.jsx)(`strong`,{children:`نقشه در زمان نیاز بارگذاری می‌شود`}),(0,g.jsx)(`small`,{children:`برای کاهش مصرف اینترنت، فایل نقشه تا رسیدن شما به این بخش دریافت نمی‌شود.`}),(0,g.jsx)(`button`,{type:`button`,onClick:()=>o(!0),children:`نمایش نقشه`})]})}):(0,g.jsx)(`div`,{className:`listing-map-empty`,children:`مختصات عمومی برای این آگهی موجود نیست.`})}function T(e,t,n){return t<=1?0:(Math.max(0,Math.min(e,t-1))+n+t)%t}function E(e,t){let n=t.x-e.x,r=t.y-e.y;return Math.abs(n)<45||Math.abs(n)<Math.abs(r)*1.3?0:n<0?1:-1}function D({images:e,title:t}){let n=(0,h.useMemo)(()=>Array.isArray(e)?e.filter(e=>typeof e?.url==`string`&&e.url.trim()):[],[e]),[i,a]=(0,h.useState)(0),[s,c]=(0,h.useState)(!1),[l,u]=(0,h.useState)({}),d=(0,h.useRef)(null),f=(0,h.useRef)(null),p=(0,h.useRef)(0),m=Math.min(i,Math.max(n.length-1,0)),_=n[m],v=(0,h.useCallback)(e=>{n.length<2||a(t=>T(t,n.length,e))},[n.length]);(0,h.useEffect)(()=>{if(!s||!n.length)return;let e=d.current;if(!e)return;let t=document.body.style.overflow,r=document.activeElement;return document.body.style.overflow=`hidden`,e.open||e.showModal(),()=>{e.open&&e.close(),document.body.style.overflow=t,r instanceof HTMLElement&&r.isConnected&&r.focus()}},[s,n.length]);let y=e=>{(e.pointerType!==`mouse`||e.button===0)&&(f.current={x:e.clientX,y:e.clientY,id:e.pointerId},e.currentTarget.setPointerCapture?.(e.pointerId))},b=e=>{let t=f.current;if(f.current=null,!t||t.id!==e.pointerId)return;let n=E(t,{x:e.clientX,y:e.clientY});n&&(p.current=Date.now()+500,v(n))},x=e=>u(t=>t[e]?t:{...t,[e]:!0}),S=(e,n)=>e.alt||`تصویر ${o(n+1)} ${t||`آگهی`}`;if(!_)return null;let C=(e,t,n)=>l[e.url]?(0,g.jsx)(`span`,{className:`${n} listing-photo__unavailable`,children:`تصویر در دسترس نیست`}):(0,g.jsx)(`img`,{className:n,src:e.url,alt:S(e,t),draggable:`false`,loading:n===`listing-photo__thumbnail-image`?`lazy`:`eager`,referrerPolicy:`no-referrer`,onError:()=>x(e.url)}),w=n.length>1&&(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--left`,onClick:()=>v(-1),"aria-label":`تصویر قبلی`,title:`تصویر قبلی`,children:(0,g.jsx)(r,{name:`back`,size:21})}),(0,g.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--right`,onClick:()=>v(1),"aria-label":`تصویر بعدی`,title:`تصویر بعدی`,children:(0,g.jsx)(r,{name:`arrow`,size:21})})]});return(0,g.jsxs)(`section`,{className:`listing-photo`,"aria-label":`تصاویر آگهی`,children:[(0,g.jsxs)(`div`,{className:`listing-photo__header`,children:[(0,g.jsx)(`h2`,{children:`تصاویر ملک`}),(0,g.jsxs)(`span`,{children:[o(n.length),` تصویر`]})]}),(0,g.jsxs)(`div`,{className:`listing-photo__stage`,children:[(0,g.jsxs)(`button`,{type:`button`,className:`listing-photo__open`,onPointerDown:y,onPointerUp:b,onPointerCancel:()=>{f.current=null},onClick:()=>{Date.now()>=p.current&&c(!0)},"aria-label":`نمایش بزرگ تصویر ${o(m+1)} از ${o(n.length)}`,title:`نمایش بزرگ تصویر`,children:[C(_,m,`listing-photo__image`),(0,g.jsx)(`span`,{className:`listing-photo__expand`,"aria-hidden":`true`,children:(0,g.jsx)(r,{name:`expand`,size:18})})]}),w,(0,g.jsxs)(`span`,{className:`listing-photo__counter`,"aria-live":`polite`,dir:`ltr`,children:[o(m+1),` / `,o(n.length)]})]}),n.length>1&&(0,g.jsx)(`div`,{className:`listing-photo__thumbnails`,"aria-label":`انتخاب تصویر`,children:n.map((e,t)=>(0,g.jsx)(`button`,{type:`button`,className:`listing-photo__thumbnail${t===m?` listing-photo__thumbnail--active`:``}`,onClick:()=>a(t),"aria-label":`نمایش تصویر ${o(t+1)}`,"aria-pressed":t===m,children:C(e,t,`listing-photo__thumbnail-image`)},`${e.url}-${t}`))}),(0,g.jsxs)(`dialog`,{ref:d,className:`listing-photo-viewer`,"aria-label":`نمایش تصاویر ملک`,onClose:()=>c(!1),onKeyDown:e=>{e.key===`ArrowLeft`&&(e.preventDefault(),v(-1)),e.key===`ArrowRight`&&(e.preventDefault(),v(1))},children:[(0,g.jsxs)(`div`,{className:`listing-photo-viewer__bar`,dir:`rtl`,children:[(0,g.jsxs)(`div`,{className:`listing-photo-viewer__heading`,children:[(0,g.jsx)(`strong`,{children:`تصاویر ملک`}),(0,g.jsxs)(`span`,{"aria-live":`polite`,dir:`ltr`,children:[o(m+1),` / `,o(n.length)]})]}),(0,g.jsx)(`button`,{type:`button`,className:`listing-photo-viewer__close`,onClick:()=>c(!1),"aria-label":`بستن نمایش تصاویر`,title:`بستن`,autoFocus:!0,children:(0,g.jsx)(r,{name:`close`,size:22})})]}),(0,g.jsxs)(`div`,{className:`listing-photo-viewer__content`,children:[(0,g.jsx)(`div`,{className:`listing-photo-viewer__swipe`,onPointerDown:y,onPointerUp:b,onPointerCancel:()=>{f.current=null},children:C(_,m,`listing-photo-viewer__image`)}),w]})]})]})}function O(e){let t=e?.property||{},n=e?.amenities||{},r=[],i=[];return n.parking===!1&&r.push(`پارکینگ ندارد`),n.elevator===!1&&Number.isFinite(t.floor)&&t.floor>0?r.push(`طبقه بالای همکف بدون آسانسور`):n.elevator===!1&&r.push(`آسانسور ندارد`),(!Number.isFinite(t.area)||t.area<=0)&&i.push(`متراژ`),Number.isFinite(t.constructionYear)||i.push(`سال ساخت`),Number.isFinite(t.floor)||i.push(`طبقه`),e?.propertyDetails?.deedType?.trim()||i.push(`نوع سند`),typeof n.parking!=`boolean`&&i.push(`وضعیت پارکینگ`),typeof n.elevator!=`boolean`&&i.push(`وضعیت آسانسور`),{highlights:r,missing:i}}function k(e){let t=e?.listing,n=t?.evidence?.comparableCount,r=t?.valuation?.nearbyPricePerMeter,i=t?.asking?.askingPricePerMeter;if(!Number.isInteger(n)||n<5||!Number.isFinite(r)||r<=0||!Number.isFinite(i)||i<=0)return null;let a=i-r;return{sampleCount:n,reference:r,asking:i,difference:a,percent:a/r*100}}var A=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function j(e){if(!e)return`نامشخص`;let t=new Date(e);return Number.isNaN(t.valueOf())?`نامشخص`:A.format(t)}function M({listing:e,scoreDetail:t,scoreLoading:n}){let{highlights:a,missing:s}=O(e),c=k(t),l=c&&Math.abs(c.percent)>=.05?c.percent>0?`بالاتر`:`پایین‌تر`:null;return(0,g.jsxs)(`section`,{className:`listing-decision`,"aria-labelledby":`listing-decision-title`,children:[(0,g.jsxs)(`div`,{className:`listing-decision__heading`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`span`,{className:`listing-decision__eyebrow`,children:`نگاه سریع`}),(0,g.jsx)(`h2`,{id:`listing-decision-title`,children:`خلاصه بررسی آگهی`})]}),(0,g.jsxs)(`a`,{href:`#owj-specs`,children:[`مشخصات کامل `,(0,g.jsx)(r,{name:`back`,size:15})]})]}),(0,g.jsxs)(`dl`,{className:`listing-decision__facts`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`قیمت کل`}),(0,g.jsx)(`dd`,{children:i(e.pricing?.price)})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`قیمت هر متر`}),(0,g.jsx)(`dd`,{children:i(e.pricing?.pricePerMeter)})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`وضعیت آگهی`}),(0,g.jsx)(`dd`,{children:p[e.lifecycle?.status]||`نامشخص`})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`آخرین مشاهده آگهی`}),(0,g.jsx)(`dd`,{children:j(e.lastSeenAt)})]}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:`آخرین بررسی جزئیات و قیمت`}),(0,g.jsx)(`dd`,{children:j(e.lifecycle?.detailFetchedAt)})]})]}),(0,g.jsxs)(`div`,{className:`listing-decision__columns`,children:[(0,g.jsxs)(`div`,{className:`listing-decision__column`,children:[(0,g.jsxs)(`h3`,{children:[(0,g.jsx)(r,{name:`alert`,size:17}),` نکات قابل توجه`]}),a.length>0?(0,g.jsx)(`ul`,{className:`listing-decision__notes`,children:a.map(e=>(0,g.jsx)(`li`,{children:e},e))}):(0,g.jsx)(`p`,{children:`مورد مشخصی از اطلاعات موجود شناسایی نشد.`}),s.length>0&&(0,g.jsxs)(`p`,{className:`listing-decision__missing`,children:[(0,g.jsx)(`strong`,{children:`اطلاعات نامشخص:`}),` `,s.join(`، `)]})]}),(0,g.jsxs)(`div`,{className:`listing-decision__column listing-decision__comparison`,children:[(0,g.jsxs)(`h3`,{children:[(0,g.jsx)(r,{name:`trend`,size:17}),` مقایسه قیمت هر متر`]}),n?(0,g.jsx)(`p`,{role:`status`,children:`در حال دریافت تحلیل قیمت…`}):c?(0,g.jsxs)(g.Fragment,{children:[(0,g.jsx)(`p`,{className:`listing-decision__result`,children:l?(0,g.jsxs)(g.Fragment,{children:[(0,g.jsxs)(`strong`,{children:[o(Math.round(Math.abs(c.percent)*10)/10),`٪ `,l]}),` `,`از مبنای نمونه‌ها`]}):(0,g.jsx)(`strong`,{children:`تقریباً برابر با مبنای نمونه‌ها`})}),(0,g.jsxs)(`p`,{children:[`قیمت هر متر آگهی در زمان تحلیل:`,` `,(0,g.jsx)(`b`,{children:i(c.asking)})]}),(0,g.jsxs)(`p`,{children:[`میانه وزنی تعدیل‌شده نمونه‌ها:`,` `,(0,g.jsx)(`b`,{children:i(c.reference)})]}),l&&(0,g.jsxs)(`p`,{children:[`اختلاف هر متر:`,` `,(0,g.jsx)(`b`,{children:i(Math.abs(c.difference))})]}),(0,g.jsxs)(`small`,{children:[`بر اساس `,o(c.sampleCount),` آگهی مشابه در تحلیل `,j(t.generatedAt),`. قیمت‌ها پیشنهادی‌اند، نه قیمت معامله قطعی؛ مبنای مقایسه برای تفاوت ویژگی‌های ملک تعدیل شده است.`]}),(0,g.jsxs)(`a`,{href:`#owj-comparables`,children:[`مشاهده نمونه‌ها `,(0,g.jsx)(r,{name:`back`,size:14})]})]}):(0,g.jsx)(`p`,{children:`تحلیل قیمت با حداقل ۵ نمونه مشابه معتبر در دسترس نیست.`})]})]})]})}var N={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`,unknown:`نامشخص`},P={deedType:`نوع سند`,buildingDirection:`جهت ساختمان`,unitPosition:`موقعیت واحد`,propertyType:`نوع ملک`,buildingCondition:`وضعیت بنا`,heating:`گرمایش`,cooling:`سرمایش`},F={"strong-value":`فرصت خرید بسیار خوب`,promising:`ارزش بررسی دارد`,fair:`قیمت نسبتاً منصفانه`,"weak-value":`ارزش خرید پایین`};function I(e){return e==null||typeof e!=`string`&&typeof e!=`number`?e:String(e).replace(/[0-9\u0660-\u0669]/g,e=>{let t=e.charCodeAt(0),n=t>=1632?t-1632:t-48;return String.fromCharCode(1776+n)})}var L=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeZone:`Asia/Tehran`}),R=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function z(e,t){let n=e?.at||e?.text||t,r=e?.source===`first-seen-fallback`||!e?.at&&!e?.text&&t;if(!n)return`زمان ثبت در منبع درج نشده است`;if(typeof n==`string`&&/^\d{4}-\d{2}-\d{2}(?:T|\s|$)/.test(n)){let e=new Date(n);if(!Number.isNaN(e.valueOf())){let t=/[T\s]\d{2}:\d{2}/.test(n)?R.format(e):L.format(e);return r?`اولین مشاهده: ${t}`:`زمان انتشار: ${t}`}}return I(n)}function B(e){let t=Number.isFinite(e.routeDistanceMeters)?e.routeDistanceMeters:e.distanceMeters,n=Number.isFinite(e.routeDurationSeconds)?Math.max(1,Math.round(e.routeDurationSeconds/60)):null;return{distance:`${o(t)} متر`,duration:n===null?null:`${o(n)} دقیقه پیاده`}}var V=`
/* All presentation rules are intentionally embedded in SavedListingDetailPage.jsx.
   They are scoped to .owj-detail-page to avoid affecting other OWJ screens. */
.owj-detail-page {
  min-height: 100svh;
  min-width: 0;
  background: ${l.bg};
  color: ${l.text};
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
  color: ${l.textMuted};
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
  color: ${l.textSec};
  transition: color .18s ease;
}
.owj-detail-page .saved-detail-breadcrumb a:hover { color: ${l.primary}; }
.owj-detail-page .saved-detail-breadcrumb span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  color: ${l.text};
}
.owj-detail-page .saved-detail-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 365px);
  gap: clamp(20px, 3vw, 40px);
  align-items: start;
  padding: clamp(22px, 3vw, 38px);
  margin: 0 0 20px;
  background: ${l.surface};
  border: 1px solid ${l.border};
  border-radius: 24px;
  box-shadow: ${l.shadow};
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
  background: ${l.primary};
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
  border: 1px solid ${l.borderMed};
  border-radius: 999px;
  background: ${l.raised};
  color: ${l.textSec};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.65;
  white-space: normal;
  overflow-wrap: anywhere;
}
.owj-detail-page .status-pill--active {
  background: ${l.secondaryBg};
  color: ${l.secondaryDark};
  border-color: ${l.secondaryBg2};
}
.owj-detail-page .score-tag {
  background: ${l.primaryBg};
  color: ${l.primary};
  border-color: ${l.primaryBg2};
}
.owj-detail-page .score-tag--strong-value {
  background: ${l.greenBg}; color: ${l.green}; border-color: ${l.greenBg2};
}
.owj-detail-page .score-tag--fair,
.owj-detail-page .score-tag--weak-value {
  background: ${l.orangeBg}; color: ${l.orange}; border-color: ${l.orangeBg2};
}
.owj-detail-page .score-tag--scenario {
  background: ${l.raised}; color: ${l.textSec}; border-color: ${l.border};
}
.owj-detail-page .saved-detail-hero h1 {
  max-width: 760px;
  margin: 0 0 13px;
  color: ${l.text};
  font-size: clamp(23px, 3vw, 35px);
  font-weight: 900;
  letter-spacing: -.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-description__text {
  margin: 0;
  max-width: 750px;
  color: ${l.textSec};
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
  color: ${l.primary};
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
  border-top: 1px solid ${l.border};
}
.owj-detail-page .saved-detail-highlights > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px;
  background: ${l.raised};
  border: 1px solid ${l.border};
  border-radius: 12px;
  font-size: 12px;
  color: ${l.textSec};
}
.owj-detail-page .saved-detail-highlights strong {
  font-size: 13px; color: ${l.text}; font-weight: 800;
}
.owj-detail-page .saved-detail-price {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 11px;
  align-self: stretch;
  padding: 24px 21px;
  border-radius: 20px;
  background: ${l.raised};
  border: 1px solid ${l.borderMed};
}
.owj-detail-page .saved-detail-price > span {
  color: ${l.textMuted}; font-size: 12px; font-weight: 650;
}
.owj-detail-page .saved-detail-price > strong {
  color: ${l.text};
  font-size: clamp(25px, 2.3vw, 31px);
  font-weight: 900;
  line-height: 1.65;
  letter-spacing: -.55px;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-detail-price > small {
  color: ${l.textSec};
  font-size: 12px;
  line-height: 1.9;
  padding-bottom: 19px;
  margin-bottom: 6px;
  border-bottom: 1px solid ${l.borderMed};
}
.owj-detail-page .saved-detail-price > a,
.owj-detail-page .saved-detail-price > button {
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
  transition: background .18s ease, border-color .18s ease, transform .18s ease;
}
.owj-detail-page .saved-detail-price > a {
  order: 0;
  background: ${l.primary};
  border: 1px solid ${l.primary};
  color: #fff;
}
.owj-detail-page .saved-detail-price > a:hover { background: ${l.primaryLight}; transform: translateY(-1px); }
.owj-detail-page .saved-detail-price > button {
  order: 1;
  background: ${l.surface};
  border: 1px solid ${l.borderLight};
  color: ${l.text};
}
.owj-detail-page .saved-detail-price > button:hover:not(:disabled) { background: ${l.surfaceHover}; }
.owj-detail-page :where(.saved-detail-price button, .nearby-refresh):disabled {
  opacity: .58; cursor: not-allowed;
}
.owj-detail-page .saved-refetch-status {
  order: 2;
  margin: 0;
  color: ${l.textSec};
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
  border: 1px solid ${l.borderMed};
  background: ${l.surface};
  color: ${l.textSec};
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  transition: color .18s ease, background .18s ease, border-color .18s ease;
}
.owj-detail-page .saved-detail-jumps a:hover,
.owj-detail-page .saved-detail-jumps a:focus-visible {
  border-color: ${l.primaryBg2};
  background: ${l.primaryBg};
  color: ${l.primary};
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
  background: ${l.surface};
  border: 1px solid ${l.border};
  border-radius: 21px;
  box-shadow: ${l.shadow};
  scroll-margin-top: 100px;
}
.owj-detail-page .saved-panel--wide,
.owj-detail-page .saved-panel--map {
  grid-column: 1 / -1;
}
.owj-detail-page .saved-panel h2 {
  margin: 0 0 15px;
  color: ${l.text};
  font-size: clamp(16px, 1.7vw, 19px);
  font-weight: 850;
  line-height: 1.65;
}
.owj-detail-page .saved-panel > p,
.owj-detail-page .saved-panel__head p {
  margin: 5px 0 0;
  color: ${l.textSec};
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
  border-color: ${l.primaryBg2};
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
  border: 1px solid ${l.primaryBg2};
  background: ${l.primaryBg};
  color: ${l.primary};
  font-size: 31px;
  font-weight: 900;
  line-height: 1.4;
  text-align: center;
}
.owj-detail-page .score-final small {
  color: ${l.primary};
  font-size: 10px;
  font-weight: 750;
  line-height: 1.6;
  text-align: center;
}
.owj-detail-page .score-final--strong-value {
  color: ${l.green}; border-color: ${l.greenBg2}; background: ${l.greenBg};
}
.owj-detail-page .score-final--strong-value small { color: ${l.green}; }
.owj-detail-page .score-final--weak-value {
  color: ${l.red}; border-color: ${l.redBg2}; background: ${l.redBg};
}
.owj-detail-page .score-final--weak-value small { color: ${l.red}; }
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
  background: ${l.raised};
  border: 1px solid ${l.border};
  border-radius: 13px;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dt,
.owj-detail-page .saved-stack dt {
  margin: 0;
  color: ${l.textMuted};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dd,
.owj-detail-page .saved-stack dd {
  margin: 0;
  color: ${l.text};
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
  background: ${l.primaryBg};
  border: 1px dashed ${l.primaryBg2};
  color: ${l.textSec};
  overflow-x: auto;
  scrollbar-width: thin;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.owj-detail-page .score-equation span {
  color: ${l.text}; font-size: 16px; font-weight: 800; background:white;
}
.owj-detail-page .score-equation b { color: ${l.textMuted}; font-size: 17px; }
.owj-detail-page .score-equation strong {
  color: ${l.primary}; font-size: 20px; font-weight: 900;
}
.owj-detail-page .score-valuation-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.owj-detail-page .score-valuation-grid > div { background: ${l.surface}; border-color: ${l.borderMed}; }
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
  background: ${l.raised};
  color: ${l.textSec};
  font-size: 12px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}
.owj-detail-page .score-explanations li::before {
  content: '•';
  position: absolute;
  top: 10px;
  right: 12px;
  color: ${l.secondaryDark};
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
  border: 1px solid ${l.borderLight};
  background: ${l.surface};
  color: ${l.text};
  border-radius: 11px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
  transition: background .18s ease;
}
.owj-detail-page .nearby-refresh:hover:not(:disabled) { background: ${l.raised}; }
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
  border: 1px solid ${l.border};
  background: ${l.raised};
  border-radius: 13px;
}
.owj-detail-page .nearby-place-list article > span {
  flex: none;
  display: grid;
  place-items: center;
  min-width: 53px;
  min-height: 38px;
  padding: 7px 10px;
  color: ${l.secondaryDark};
  background: ${l.secondaryBg};
  border-radius: 10px;
  font-size: 11px;
  font-weight: 750;
}
.owj-detail-page .nearby-place-list article > div {
  display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 4px;
}
.owj-detail-page .nearby-place-list article strong {
  color: ${l.text}; font-size: 12px; font-weight: 800; line-height: 1.7;
}
.owj-detail-page .nearby-place-list article small {
  color: ${l.textMuted}; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere;
}
.owj-detail-page .nearby-place-list article b {
  display: flex; flex-direction: column; align-items: flex-end; gap: 3px;
  color: ${l.text}; flex: none; font-size: 12px; font-weight: 800;
  white-space: nowrap;
}
.owj-detail-page .nearby-place-list article b small {
  color: ${l.secondaryDark}; font-size: 10px; font-weight: 750;
}
.owj-detail-page .nearby-place-list > p {
  grid-column: 1/-1;
  margin: 0;
  color: ${l.textMuted};
  padding: 15px;
  border-radius: 13px;
  background: ${l.raised};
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
  border-bottom: 1px solid ${l.border};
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
  background: ${l.secondaryBg};
  color: ${l.secondaryDark};
  border: 1px solid ${l.secondaryBg2};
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
  border: 1px solid ${l.borderMed};
  border-radius: 11px;
  background: ${l.raised};
  color: ${l.textSec};
  font-size: 12px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page .saved-amenity::before {
  content: '•'; font-size: 14px; font-weight: 900; line-height: 1;
}
.owj-detail-page .saved-amenity--yes {
  color: ${l.green}; background: ${l.greenBg}; border-color: ${l.greenBg2};
}
.owj-detail-page .saved-amenity--yes::before { content: '✓'; }
.owj-detail-page .saved-amenity--no {
  color: ${l.textMuted}; background: ${l.raised}; border-color: ${l.border};
}
.owj-detail-page .saved-amenity--no::before { content: '−'; }
.owj-detail-page .saved-amenity--unknown::before { content: none; }
.owj-detail-page .coverage-meter {
  display: block;
  height: 9px;
  width: 100%;
  margin: 8px 0 17px;
  overflow: hidden;
  background: ${l.borderLight};
  border-radius: 999px;
}
.owj-detail-page .coverage-meter > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: ${l.secondary};
  transition: width .5s ease;
}
.owj-detail-page .saved-panel > strong:not(.saved-advertiser) {
  color: ${l.text}; font-size: 26px; font-weight: 900;
}
.owj-detail-page .owj-detail-state {
  display: grid;
  place-items: center;
  min-height: min(67vh, 650px);
  margin: 20px 0;
  padding: 28px 16px;
  border: 1px solid ${l.border};
  border-radius: 22px;
  background: ${l.surface};
  box-shadow: ${l.shadow};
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
  background: ${l.primaryBg};
  color: ${l.primary};
}
.owj-detail-page .owj-detail-state--error .owj-detail-state__icon {
  background: ${l.redBg}; color: ${l.red};
}
.owj-detail-page .owj-detail-state h1 {
  font-size: 21px;
  line-height: 1.7;
  margin: 0 0 8px;
  font-weight: 900;
  color: ${l.text};
}
.owj-detail-page .owj-detail-state p {
  color: ${l.textSec};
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
  border: 1px solid ${l.primaryBg2};
  background: ${l.primaryBg};
  color: ${l.primary};
  font-size: 12px;
  font-weight: 800;
  text-decoration: none;
}
@media (max-width: 1020px) {
  .owj-detail-page .saved-detail-hero { grid-template-columns: minmax(0, 1fr); }
  .owj-detail-page .saved-detail-price { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; }
  .owj-detail-page .saved-detail-price > span,
  .owj-detail-page .saved-detail-price > strong,
  .owj-detail-page .saved-detail-price > small,
  .owj-detail-page .saved-refetch-status { grid-column: 1 / -1; }
  .owj-detail-page .saved-detail-price > small { margin: -2px 0 6px; padding-bottom: 13px; }
  .owj-detail-page .score-component-grid,
  .owj-detail-page .score-valuation-grid,
  .owj-detail-page .saved-facts { grid-template-columns: repeat(3, minmax(0,1fr)); }
}
@media (max-width: 767px) {
  .owj-detail-page .saved-detail-main { padding: 15px 15px 64px; }
  .owj-detail-page .saved-detail-breadcrumb { margin-bottom: 12px; }
  .owj-detail-page .saved-detail-hero { padding: 22px; border-radius: 20px; gap: 22px; }
  .owj-detail-page .saved-detail-hero h1 { font-size: 25px; }
  .owj-detail-page .saved-detail-price { padding: 19px; }
  .owj-detail-page .saved-detail-grid { grid-template-columns: 1fr; gap: 14px; }
  .owj-detail-page .saved-panel--wide,
  .owj-detail-page .saved-panel--map { grid-column: auto; }
  .owj-detail-page .saved-panel { padding: 20px; border-radius: 19px; scroll-margin-top: 120px; }
  .owj-detail-page .score-component-grid,
  .owj-detail-page .score-valuation-grid,
  .owj-detail-page .saved-facts { grid-template-columns: repeat(2, minmax(0,1fr)); }
  .owj-detail-page .comparable-list,
  .owj-detail-page .nearby-place-list { grid-template-columns: 1fr; }
  .owj-detail-page .saved-panel--map .saved-panel__head { align-items: stretch; flex-direction: column; }
  .owj-detail-page .nearby-refresh { width: 100%; }
}
@media (max-width: 420px) {
  .owj-detail-page .saved-detail-main { padding: 11px 12px 54px; }
  .owj-detail-page .saved-detail-hero { padding: 19px 17px; border-radius: 18px; }
  .owj-detail-page .saved-detail-hero h1 { font-size: 23px; }
  .owj-detail-page .saved-detail-highlights { gap: 7px; }
  .owj-detail-page .saved-detail-highlights > span { padding: 8px 10px; font-size: 11px; }
  .owj-detail-page .saved-detail-price { display: flex; padding: 17px; gap: 9px; }
  .owj-detail-page .saved-detail-price > small { margin-bottom: 5px; }
  .owj-detail-page .saved-panel { padding: 17px 15px; }
  .owj-detail-page .saved-panel__head { gap: 13px; }
  .owj-detail-page .score-final { min-width: 98px; padding: 9px; font-size: 28px; }
  .owj-detail-page .score-final small { font-size: 9px; }
  .owj-detail-page .score-component-grid > div,
  .owj-detail-page .score-valuation-grid > div,
  .owj-detail-page .saved-facts > div { padding: 13px 10px; }
  .owj-detail-page .saved-facts dd,
  .owj-detail-page .score-component-grid dd,
  .owj-detail-page .score-valuation-grid dd { font-size: 14px; }
  .owj-detail-page .comparable-list article { padding: 14px; gap: 9px; }
  .owj-detail-page .nearby-place-list article { padding: 11px; gap: 8px; }
  .owj-detail-page .nearby-place-list article b { white-space: normal; }
}
@media (prefers-reduced-motion: reduce) {
  .owj-detail-page *, .owj-detail-page *::before, .owj-detail-page *::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
    scroll-behavior: auto !important;
  }
}

`;function H({label:e,value:t}){return(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`dt`,{children:e}),(0,g.jsx)(`dd`,{children:I(t??`—`)})]})}function U({description:e}){let t=(0,h.useRef)(null),[n,r]=(0,h.useState)(!1),[i,a]=(0,h.useState)(!1),o=I(e||`توضیح عمومی برای این آگهی ذخیره نشده است.`);return(0,h.useEffect)(()=>r(!1),[e]),(0,h.useLayoutEffect)(()=>{let e=t.current;if(!e)return;let n=!0,r=()=>{if(!n)return;let t=Number.parseFloat(window.getComputedStyle(e).lineHeight);a(Number.isFinite(t)&&e.scrollHeight>t*3+1)};r();let i=typeof ResizeObserver>`u`?null:new ResizeObserver(r);return i?.observe(e),window.addEventListener(`resize`,r),document.fonts?.ready.then(r),()=>{n=!1,i?.disconnect(),window.removeEventListener(`resize`,r)}},[o,n]),(0,g.jsxs)(`div`,{className:`saved-description`,children:[(0,g.jsx)(`p`,{id:`listing-description`,ref:t,className:`saved-description__text${n?``:` saved-description__text--collapsed`}`,children:o}),i&&(0,g.jsx)(`button`,{className:`saved-description__toggle`,type:`button`,"aria-expanded":n,"aria-controls":`listing-description`,onClick:()=>r(e=>!e),children:n?`نمایش کمتر`:`نمایش بیشتر`})]})}function W({token:e}){c();let[t,n]=(0,h.useState)(null),[l,p]=(0,h.useState)(null),[_,v]=(0,h.useState)(!1),[y,b]=(0,h.useState)(``),[x,S]=(0,h.useState)(!1),[C,T]=(0,h.useState)(null),[E,O]=(0,h.useState)([]),[k,A]=(0,h.useState)(!0),j=C?.listing?.evidence?.comparables||[],L=d([e,...j.map(e=>e.token)]);(0,h.useEffect)(()=>{let t=new AbortController;return fetch(`/listings/${encodeURIComponent(e)}`,{signal:t.signal,headers:{accept:`application/json`}}).then(e=>e.ok?e.json():Promise.reject(Error(e.status===404?`آگهی ذخیره‌شده پیدا نشد.`:`HTTP ${e.status}`))).then(n).catch(e=>{e.name!==`AbortError`&&p(e.message)}),()=>t.abort()},[e]),(0,h.useEffect)(()=>{let t=new AbortController;return A(!0),Promise.all([fetch(`/score-details/${encodeURIComponent(e)}`,{signal:t.signal}).then(e=>e.ok?e.json():null),fetch(`/listings/${encodeURIComponent(e)}/scenario-scores`,{signal:t.signal}).then(e=>e.ok?e.json():{scores:[]})]).then(([e,t])=>{T(e),O(t?.scores||[])}).catch(e=>{e.name!==`AbortError`&&T(null)}).finally(()=>{t.signal.aborted||A(!1)}),()=>t.abort()},[e]);let R=async()=>{v(!0),b(``);try{let t=await fetch(`/listings/${encodeURIComponent(e)}/refetch`,{method:`POST`,headers:{accept:`application/json`}}),r=await t.json();if(!t.ok)throw Error(r.message||`HTTP ${t.status}`);n(r.listing),b(r.changed?`جزئیات تازه دریافت و ذخیره شد.`:`آگهی بررسی شد؛ تغییری وجود نداشت.`)}catch(e){b(`بازیابی ناموفق بود: ${e.message}`)}finally{v(!1)}},W=async()=>{S(!0),b(``);try{let t=await fetch(`/listings/${encodeURIComponent(e)}/nearby-places`,{method:`POST`,headers:{accept:`application/json`}}),r=await t.json();if(!t.ok)throw Error(r.message||`HTTP ${t.status}`);n(r.listing),b(`${o(r.nearbyPlaces.length)} مکان حمل‌ونقل عمومی ذخیره شد.`)}catch(e){b(`دریافت مکان‌های اطراف ناموفق بود: ${e.message}`)}finally{S(!1)}};if(!t&&!l)return(0,g.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,g.jsx)(`style`,{children:V}),(0,g.jsx)(s,{active:`listings`}),(0,g.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,g.jsx)(`section`,{className:`owj-detail-state`,role:`status`,"aria-live":`polite`,children:(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,g.jsx)(r,{name:`building`,size:29})}),(0,g.jsx)(`h1`,{children:`در حال بارگذاری جزئیات آگهی…`}),(0,g.jsx)(`p`,{children:`اطلاعات ملک، قیمت و موقعیت مکانی در حال دریافت است.`})]})})})]});if(l)return(0,g.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,g.jsx)(`style`,{children:V}),(0,g.jsx)(s,{active:`listings`}),(0,g.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,g.jsx)(`section`,{className:`owj-detail-state owj-detail-state--error`,role:`alert`,children:(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,g.jsx)(r,{name:`alert`,size:29})}),(0,g.jsx)(`h1`,{children:`جزئیات آگهی در دسترس نیست`}),(0,g.jsx)(`p`,{children:I(l)}),(0,g.jsx)(`a`,{href:`/catalog`,children:`بازگشت به فهرست آگهی‌ها`})]})})})]});let G=t.property||{},K=t.pricing||{},q=C?.listing?.scores?C.listing:null,J=q?.formula;return(0,g.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,g.jsx)(`style`,{children:V}),(0,g.jsx)(s,{active:`listings`}),(0,g.jsxs)(`main`,{className:`saved-detail-main`,id:`main-content`,tabIndex:-1,children:[(0,g.jsxs)(`nav`,{className:`saved-detail-breadcrumb`,"aria-label":`مسیر صفحه`,children:[(0,g.jsx)(`a`,{href:`/catalog`,children:`آگهی‌ها`}),(0,g.jsx)(`span`,{"aria-hidden":`true`,children:`‹`}),(0,g.jsx)(`span`,{children:I(t.neighborhood||t.token)})]}),(0,g.jsxs)(`header`,{className:`saved-detail-hero`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsxs)(`div`,{className:`catalog-tags`,children:[(0,g.jsx)(`span`,{className:`status-pill status-pill--active`,children:I(N[t.advertiserType]||`نامشخص`)}),(0,g.jsx)(`span`,{className:`status-pill`,children:I(t.neighborhood||`مکان نامشخص`)}),(0,g.jsx)(`span`,{className:`status-pill`,children:z(t.publication,t.firstSeenAt)}),q&&(0,g.jsxs)(`span`,{className:`score-tag score-tag--${q.scores.band}`,children:[`امتیاز اصلی `,o(q.scores.recommendation),` ·`,` `,F[q.scores.band]]}),E.map(e=>(0,g.jsxs)(`span`,{className:`score-tag score-tag--scenario`,children:[I(e.name),`: `,o(e.recommendation)]},e.scenarioId))]}),(0,g.jsx)(`h1`,{children:I(t.title)}),(0,g.jsx)(U,{description:t.description},t.token),(0,g.jsxs)(`div`,{className:`saved-detail-highlights`,"aria-label":`مشخصات کلیدی ملک`,children:[(0,g.jsxs)(`span`,{children:[`متراژ `,(0,g.jsxs)(`strong`,{children:[o(G.area),` متر`]})]}),(0,g.jsxs)(`span`,{children:[`اتاق `,(0,g.jsx)(`strong`,{children:o(G.rooms)})]}),(0,g.jsxs)(`span`,{children:[`سال ساخت`,` `,(0,g.jsx)(`strong`,{children:a(G.constructionYear)})]})]})]}),(0,g.jsxs)(`aside`,{className:`saved-detail-price`,children:[(0,g.jsx)(`span`,{children:`قیمت کل`}),(0,g.jsx)(`strong`,{children:i(K.price)}),(0,g.jsxs)(`small`,{children:[`هر متر `,i(K.pricePerMeter)]}),(0,g.jsxs)(`button`,{type:`button`,onClick:R,disabled:_,children:[(0,g.jsx)(r,{name:`refresh`,size:16}),_?`در حال دریافت…`:`دریافت دوباره جزئیات`]}),(0,g.jsxs)(`a`,{href:t.url,target:`_blank`,rel:`noreferrer`,children:[`مشاهده آگهی `,(0,g.jsx)(r,{name:`external`,size:16})]}),(0,g.jsx)(`p`,{className:`saved-refetch-status`,"aria-live":`polite`,children:I(y)})]})]}),(0,g.jsx)(f,{token:e,assignments:L,removed:t.lifecycle?.status===`removed`}),(0,g.jsx)(M,{listing:t,scoreDetail:C,scoreLoading:k}),(0,g.jsx)(D,{images:t.images,title:t.title},t.token),(0,g.jsxs)(`nav`,{className:`saved-detail-jumps`,"aria-label":`دسترسی سریع به بخش‌های آگهی`,children:[(0,g.jsx)(`a`,{href:`#owj-specs`,children:`مشخصات ملک`}),(0,g.jsx)(`a`,{href:`#owj-pricing`,children:`قیمت‌گذاری`}),(0,g.jsx)(`a`,{href:`#owj-amenities`,children:`امکانات`}),(0,g.jsx)(`a`,{href:`#owj-map`,children:`موقعیت روی نقشه`}),q&&(0,g.jsx)(`a`,{href:`#owj-score`,children:`تحلیل امتیاز`}),q&&(0,g.jsx)(`a`,{href:`#owj-comparables`,children:`خانه‌های مشابه`})]}),(0,g.jsxs)(`div`,{className:`saved-detail-grid`,children:[q&&(0,g.jsxs)(`section`,{id:`owj-score`,className:`saved-panel saved-panel--wide score-detail-panel`,children:[(0,g.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`h2`,{children:`امتیاز، محاسبه و نتیجه نهایی`}),(0,g.jsxs)(`p`,{children:[`نسخه `,I(C.scoringVersion),` · رتبه`,` `,o(C.population.rank),` از`,` `,o(C.population.total)]})]}),(0,g.jsxs)(`strong`,{className:`score-final score-final--${q.scores.band}`,children:[o(q.scores.recommendation),(0,g.jsx)(`small`,{children:F[q.scores.band]})]})]}),(0,g.jsxs)(`div`,{className:`score-component-grid`,children:[(0,g.jsx)(H,{label:`ارزش قیمت ترکیبی`,value:o(q.scores.dealValue)}),(0,g.jsx)(H,{label:`مقایسه با مدل`,value:o(q.scores.modelValue)}),(0,g.jsx)(H,{label:`آگهی‌های مشابه`,value:o(q.scores.nearbyValue)}),(0,g.jsx)(H,{label:`جایگاه محلی`,value:o(q.scores.localPosition)}),(0,g.jsx)(H,{label:`اعتماد داده`,value:o(q.scores.confidence)}),(0,g.jsx)(H,{label:`ریسک`,value:o(q.scores.risk)}),(0,g.jsx)(H,{label:`کیفیت ملک`,value:o(q.scores.propertyQuality)}),(0,g.jsx)(H,{label:`کیفیت داده`,value:o(q.scores.dataQuality)})]}),Number.isFinite(J?.appliedConfidenceGate)&&Number.isFinite(J?.appliedRiskGate)&&(0,g.jsxs)(`div`,{className:`score-equation`,dir:`ltr`,children:[(0,g.jsx)(`span`,{children:o(q.scores.dealValue)}),(0,g.jsx)(`b`,{children:`×`}),(0,g.jsx)(`span`,{children:I(J.appliedConfidenceGate.toFixed(3))}),(0,g.jsx)(`b`,{children:`×`}),(0,g.jsx)(`span`,{children:I(J.appliedRiskGate.toFixed(3))}),(0,g.jsx)(`b`,{children:`=`}),(0,g.jsx)(`strong`,{children:o(q.scores.recommendation)})]}),(0,g.jsxs)(`div`,{className:`score-valuation-grid`,children:[(0,g.jsx)(H,{label:`قیمت برآوردی`,value:i(q.valuation?.predictedPrice)}),(0,g.jsx)(H,{label:`بازه پایین برآورد`,value:i(q.valuation?.predictionRangeLow)}),(0,g.jsx)(H,{label:`بازه بالای برآورد`,value:i(q.valuation?.predictionRangeHigh)}),(0,g.jsx)(H,{label:`اختلاف قیمت آگهی با برآورد`,value:i(q.valuation?.askingVsPrediction)})]}),!!q.explanations?.length&&(0,g.jsx)(`ul`,{className:`score-explanations`,children:q.explanations.map(e=>(0,g.jsx)(`li`,{children:I(e)},e))})]}),q&&!j.length&&(0,g.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,g.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,g.jsx)(`p`,{children:`برای این آگهی مقایسه مشابه کافی در خروجی فعلی وجود ندارد.`})]}),!!j.length&&(0,g.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,g.jsx)(`div`,{className:`saved-panel__head`,children:(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,g.jsxs)(`p`,{children:[o(j.length),` آگهی نزدیک و مشابه که در برآورد این ملک استفاده شده‌اند.`]})]})}),(0,g.jsx)(`div`,{className:`comparable-list`,children:j.map(e=>(0,g.jsxs)(`article`,{children:[(0,g.jsxs)(`div`,{className:`comparable-identity`,children:[(0,g.jsx)(`span`,{children:I(e.neighborhood)}),(0,g.jsx)(`a`,{href:`/listing/${e.token}`,children:I(e.title)}),(0,g.jsxs)(`small`,{children:[o(e.area),` متر ·`,` `,o(e.rooms),` اتاق · فاصله`,` `,o(e.distanceMeters),` متر`]})]}),(0,g.jsxs)(`b`,{className:`comparable-similarity`,children:[`شباهت `,o(e.similarity),`٪`]}),(0,g.jsxs)(`div`,{className:`comparable-price`,children:[(0,g.jsx)(`strong`,{children:i(e.askingPrice)}),(0,g.jsxs)(`small`,{children:[`هر متر `,i(e.askingPricePerMeter)]})]}),(0,g.jsx)(f,{token:e.token,assignments:L})]},e.token))})]}),(0,g.jsxs)(`section`,{id:`owj-map`,className:`saved-panel saved-panel--map`,children:[(0,g.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`h2`,{children:`موقعیت و حمل‌ونقل عمومی`}),(0,g.jsx)(`p`,{children:`مختصات عمومی آگهی ممکن است تقریبی باشد.`})]}),(0,g.jsx)(`button`,{className:`nearby-refresh`,type:`button`,onClick:W,disabled:x,children:x?`در حال جستجو…`:`به‌روزرسانی مکان‌های اطراف`})]}),(0,g.jsx)(w,{coordinates:t.coordinates,places:t.nearbyPlaces||[]}),(0,g.jsxs)(`div`,{className:`nearby-place-list`,children:[(t.nearbyPlaces||[]).map(e=>{let t=B(e);return(0,g.jsxs)(`article`,{children:[(0,g.jsx)(`span`,{children:e.category===`metro-station`?`مترو`:`اتوبوس`}),(0,g.jsxs)(`div`,{children:[(0,g.jsx)(`strong`,{children:I(e.title)}),(0,g.jsx)(`small`,{children:e.routeMode===`pedestrian`?`مسیر پیاده محاسبه‌شده توسط نشان`:`فاصله برآوردی سرویس مکان‌های نزدیک نشان`})]}),(0,g.jsxs)(`b`,{children:[t.distance,t.duration&&(0,g.jsx)(`small`,{children:t.duration})]})]},e.poiHash||`${e.category}-${e.title}-${e.distanceMeters}`)}),!t.nearbyPlaces?.length&&(0,g.jsx)(`p`,{children:`هنوز مکان عمومی اطراف این ملک دریافت نشده است.`})]})]}),(0,g.jsxs)(`section`,{id:`owj-specs`,className:`saved-panel saved-panel--wide`,children:[(0,g.jsx)(`h2`,{children:`مشخصات ملک`}),(0,g.jsxs)(`dl`,{className:`saved-facts`,children:[(0,g.jsx)(H,{label:`متراژ`,value:G.area==null?`—`:`${o(G.area)} متر`}),(0,g.jsx)(H,{label:`اتاق`,value:o(G.rooms)}),(0,g.jsx)(H,{label:`سال ساخت`,value:a(G.constructionYear)}),(0,g.jsx)(H,{label:`طبقه`,value:o(G.floor)}),(0,g.jsx)(H,{label:`تعداد طبقات`,value:o(G.totalFloors)}),(0,g.jsx)(H,{label:`واحد در طبقه`,value:o(G.unitsPerFloor)}),Object.entries(t.propertyDetails||{}).map(([e,t])=>(0,g.jsx)(H,{label:P[e]||e,value:t},e))]})]}),(0,g.jsxs)(`section`,{id:`owj-pricing`,className:`saved-panel saved-panel--facts`,children:[(0,g.jsx)(`h2`,{children:`قیمت‌گذاری`}),(0,g.jsxs)(`dl`,{className:`saved-stack`,children:[(0,g.jsx)(H,{label:`قیمت کل`,value:i(K.price)}),(0,g.jsx)(H,{label:`قیمت هر متر`,value:i(K.pricePerMeter)}),(0,g.jsx)(H,{label:`ودیعه`,value:i(K.deposit)}),(0,g.jsx)(H,{label:`اجاره`,value:i(K.rent)})]})]}),(0,g.jsxs)(`section`,{className:`saved-panel`,children:[(0,g.jsx)(`h2`,{children:`نوع آگهی‌دهنده`}),(0,g.jsx)(`strong`,{className:`saved-advertiser`,children:I(N[t.advertiserType]||`نامشخص`)}),(0,g.jsx)(`p`,{children:`ابتدا برچسب عمومی دیوار بررسی می‌شود و سپس زبان توضیحات آگهی، با محافظت در برابر عبارت‌هایی مانند «املاک تماس نگیرد». هیچ اطلاعات تماسی در این طبقه‌بندی ذخیره نمی‌شود.`})]}),(0,g.jsxs)(`section`,{id:`owj-amenities`,className:`saved-panel saved-panel--wide`,children:[(0,g.jsx)(`h2`,{children:`امکانات`}),(0,g.jsx)(`div`,{className:`saved-amenities`,children:Object.entries(t.amenities||{}).map(([e,t])=>(0,g.jsxs)(`span`,{className:`saved-amenity saved-amenity--${t===!0?`yes`:t===!1?`no`:`unknown`}`,children:[I(m[e]||e),`:`,` `,t===!0?`دارد`:t===!1?`ندارد`:`نامشخص`]},e))})]}),(0,g.jsxs)(`section`,{className:`saved-panel saved-panel--facts`,children:[(0,g.jsx)(`h2`,{children:`مکان و منبع`}),(0,g.jsxs)(`dl`,{className:`saved-stack`,children:[(0,g.jsx)(H,{label:`شهر`,value:t.city}),(0,g.jsx)(H,{label:`محله`,value:t.neighborhood}),(0,g.jsx)(H,{label:`دقت مختصات`,value:t.coordinates?.accuracy}),(0,g.jsx)(H,{label:`منبع استخراج`,value:t.extraction?.source})]})]}),(0,g.jsxs)(`section`,{className:`saved-panel`,children:[(0,g.jsx)(`h2`,{children:`پوشش استخراج`}),(0,g.jsx)(`div`,{className:`coverage-meter`,children:(0,g.jsx)(`span`,{style:{width:`${t.extraction?.coveragePercent||0}%`}})}),(0,g.jsxs)(`strong`,{children:[o(t.extraction?.coveragePercent||0),`٪`]}),(0,g.jsxs)(`p`,{children:[o(t.extraction?.presentFields?.length||0),` `,`فیلد کلیدی موجود است.`]})]}),!!t.attributes?.length&&(0,g.jsxs)(`section`,{className:`saved-panel saved-panel--wide`,children:[(0,g.jsx)(`h2`,{children:`ویژگی‌های ساختاریافته`}),(0,g.jsx)(`dl`,{className:`saved-facts`,children:t.attributes.map(e=>(0,g.jsx)(H,{label:e.label,value:e.value},`${e.key}-${e.label}`))})]})]})]}),(0,g.jsx)(u,{})]})}export{W as default};