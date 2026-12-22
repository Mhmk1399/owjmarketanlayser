<<<<<<<< HEAD:public/assets/SavedListingDetailPage-wcSVsuvp.js
import{a as e,n as t,r as n,t as r}from"./index-DwfDG5HI.js";import{a as i,c as a,f as o,l as s,n as c,p as l,s as u,t as d}from"./shared-DbSrIcBA.js";import{n as f,t as p}from"./ListingAssignment-CFfhwold.js";import{t as m}from"./listingLabels-PK19Am7l.js";import{n as h,r as g,t as _}from"./scoreExplanation-8Irwma45.js";var v=e(),y=n(),b=`https://static.neshan.org/sdk/maplibre/styles/light.json`,x;function S(){return x||=r(()=>import(`./neshan-maplibre-sdk-CW35iM0t.js`).then(e=>e.default),[]),x}function C(e){return Number.isFinite(e?.latitude)&&Number.isFinite(e?.longitude)}function w(e,t){let n=document.createElement(`button`);return n.type=`button`,n.className=`neshan-place-marker neshan-place-marker--${e}`,n.textContent=e===`property`?`ملک`:e===`metro`?`م`:`ا`,n.setAttribute(`aria-label`,t),n.title=t,n}function T(e,t){let n=document.createElement(`div`);n.className=`neshan-map-popup`;let r=document.createElement(`strong`);r.textContent=e;let i=document.createElement(`span`);return i.textContent=t,n.append(r,i),n}function E(e){if(Number.isFinite(e.routeDurationSeconds)){let t=Math.max(1,Math.round(e.routeDurationSeconds/60));return`${s(e.routeDistanceMeters)} متر · ${s(t)} دقیقه پیاده`}return`${s(e.distanceMeters)} متر`}function ee({coordinates:e,places:t=[]}){let n=(0,v.useRef)(null),r=(0,v.useRef)(null),i=(0,v.useRef)(null),[a,o]=(0,v.useState)(!1),[s,c]=(0,v.useState)(`idle`),[l,u]=(0,v.useState)(``);return(0,v.useEffect)(()=>{if(!C(e)||a||!n.current||!(`IntersectionObserver`in window))return;let t=new IntersectionObserver(e=>{e.some(e=>e.isIntersecting)&&(o(!0),t.disconnect())},{rootMargin:`320px 0px`});return t.observe(n.current),()=>t.disconnect()},[e?.latitude,e?.longitude,a]),(0,v.useEffect)(()=>{if(!C(e)||!a)return;let n=new AbortController,o=!1;return c(`loading`),u(``),Promise.all([S(),fetch(`/map-config`,{signal:n.signal,headers:{accept:`application/json`}}).then(async e=>{let t=await e.json();if(!e.ok)throw Error(`HTTP ${e.status}`);return t})]).then(([n,a])=>{if(o||!r.current)return;if(!a.key)throw Error(`کلید عمومی نقشه نشان تنظیم نشده است.`);i.current?.remove();let s=[e.longitude,e.latitude],l=new n.Map({container:r.current,style:b,center:s,zoom:15,minZoom:2,maxZoom:21,trackResize:!0,apiKey:a.key,logoPosition:`bottom-left`,copyRightPosition:`bottom-right`});l.addControl(new n.NavigationControl({showCompass:!1}),`top-left`);let d=new n.LngLatBounds(s,s),f=new n.Popup({offset:22}).setDOMContent(T(`موقعیت تقریبی ملک`,`مختصات عمومی ذخیره‌شده برای آگهی`));new n.Marker({element:w(`property`,`موقعیت تقریبی ملک`),anchor:`bottom`}).setLngLat(s).setPopup(f).addTo(l);for(let e of t.filter(e=>C(e.coordinates))){let t=e.category===`metro-station`?`metro`:`bus`,r=[e.coordinates.longitude,e.coordinates.latitude],i=`${e.title}، ${E(e)}`;new n.Marker({element:w(t,i),anchor:`bottom`}).setLngLat(r).setPopup(new n.Popup({offset:18}).setDOMContent(T(e.title,E(e)))).addTo(l),d.extend(r)}t.some(e=>C(e.coordinates))&&l.fitBounds(d,{padding:54,maxZoom:16,duration:0}),l.once(`load`,()=>{o||c(`ready`)}),l.on(`error`,e=>{!o&&e?.error&&u(`بخشی از داده‌های نقشه نشان بارگذاری نشد.`)}),i.current=l}).catch(e=>{!o&&e.name!==`AbortError`&&(c(`error`),u(e.message))}),()=>{o=!0,n.abort(),i.current?.remove(),i.current=null}},[e?.latitude,e?.longitude,t,a]),C(e)?(0,y.jsx)(`div`,{className:`listing-map-shell`,ref:n,children:a?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`div`,{className:`listing-map`,ref:r,"aria-label":`نقشه موقعیت تقریبی ملک، مترو و ایستگاه اتوبوس`}),s===`loading`&&(0,y.jsx)(`p`,{className:`listing-map-loading`,role:`status`,children:`در حال بارگذاری نقشه نشان…`}),l&&(0,y.jsx)(`p`,{className:`listing-map-error`,role:`alert`,children:l}),(0,y.jsxs)(`div`,{className:`listing-map-legend`,"aria-label":`راهنمای نشانگرهای نقشه`,children:[(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-property`}),`ملک`]}),(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-metro`}),`مترو`]}),(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-bus`}),`اتوبوس`]})]})]}):(0,y.jsxs)(`div`,{className:`listing-map-deferred`,"aria-label":`پیش‌نمایش نقشه موقعیت تقریبی ملک`,children:[(0,y.jsx)(`span`,{"aria-hidden":`true`,children:`⌖`}),(0,y.jsx)(`strong`,{children:`نقشه در زمان نیاز بارگذاری می‌شود`}),(0,y.jsx)(`small`,{children:`برای کاهش مصرف اینترنت، فایل نقشه تا رسیدن شما به این بخش دریافت نمی‌شود.`}),(0,y.jsx)(`button`,{type:`button`,onClick:()=>o(!0),children:`نمایش نقشه`})]})}):(0,y.jsx)(`div`,{className:`listing-map-empty`,children:`مختصات عمومی برای این آگهی موجود نیست.`})}function D(e,t,n){return t<=1?0:(Math.max(0,Math.min(e,t-1))+n+t)%t}function O(e,t){let n=t.x-e.x,r=t.y-e.y;return Math.abs(n)<45||Math.abs(n)<Math.abs(r)*1.3?0:n<0?1:-1}function te({images:e,title:t}){let n=(0,v.useMemo)(()=>Array.isArray(e)?e.filter(e=>typeof e?.url==`string`&&e.url.trim()):[],[e]),[r,a]=(0,v.useState)(0),[o,c]=(0,v.useState)(!1),[l,u]=(0,v.useState)({}),d=(0,v.useRef)(null),f=(0,v.useRef)(null),p=(0,v.useRef)(0),m=Math.min(r,Math.max(n.length-1,0)),h=n[m],g=(0,v.useCallback)(e=>{n.length<2||a(t=>D(t,n.length,e))},[n.length]);(0,v.useEffect)(()=>{if(!o||!n.length)return;let e=d.current;if(!e)return;let t=document.body.style.overflow,r=document.activeElement;return document.body.style.overflow=`hidden`,e.open||e.showModal(),()=>{e.open&&e.close(),document.body.style.overflow=t,r instanceof HTMLElement&&r.isConnected&&r.focus()}},[o,n.length]);let _=e=>{(e.pointerType!==`mouse`||e.button===0)&&(f.current={x:e.clientX,y:e.clientY,id:e.pointerId},e.currentTarget.setPointerCapture?.(e.pointerId))},b=e=>{let t=f.current;if(f.current=null,!t||t.id!==e.pointerId)return;let n=O(t,{x:e.clientX,y:e.clientY});n&&(p.current=Date.now()+500,g(n))},x=e=>u(t=>t[e]?t:{...t,[e]:!0}),S=(e,n)=>e.alt||`تصویر ${s(n+1)} ${t||`آگهی`}`;if(!h)return null;let C=(e,t,n)=>l[e.url]?(0,y.jsx)(`span`,{className:`${n} listing-photo__unavailable`,children:`تصویر در دسترس نیست`}):(0,y.jsx)(`img`,{className:n,src:e.url,alt:S(e,t),draggable:`false`,loading:n===`listing-photo__thumbnail-image`?`lazy`:`eager`,referrerPolicy:`no-referrer`,onError:()=>x(e.url)}),w=n.length>1&&(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--left`,onClick:()=>g(-1),"aria-label":`تصویر قبلی`,title:`تصویر قبلی`,children:(0,y.jsx)(i,{name:`back`,size:21})}),(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--right`,onClick:()=>g(1),"aria-label":`تصویر بعدی`,title:`تصویر بعدی`,children:(0,y.jsx)(i,{name:`arrow`,size:21})})]});return(0,y.jsxs)(`section`,{className:`listing-photo`,"aria-label":`تصاویر آگهی`,children:[(0,y.jsxs)(`div`,{className:`listing-photo__header`,children:[(0,y.jsx)(`h2`,{children:`تصاویر ملک`}),(0,y.jsxs)(`span`,{children:[s(n.length),` تصویر`]})]}),(0,y.jsxs)(`div`,{className:`listing-photo__stage`,children:[(0,y.jsxs)(`button`,{type:`button`,className:`listing-photo__open`,onPointerDown:_,onPointerUp:b,onPointerCancel:()=>{f.current=null},onClick:()=>{Date.now()>=p.current&&c(!0)},"aria-label":`نمایش بزرگ تصویر ${s(m+1)} از ${s(n.length)}`,title:`نمایش بزرگ تصویر`,children:[C(h,m,`listing-photo__image`),(0,y.jsx)(`span`,{className:`listing-photo__expand`,"aria-hidden":`true`,children:(0,y.jsx)(i,{name:`expand`,size:18})})]}),w,(0,y.jsxs)(`span`,{className:`listing-photo__counter`,"aria-live":`polite`,dir:`ltr`,children:[s(m+1),` / `,s(n.length)]})]}),n.length>1&&(0,y.jsx)(`div`,{className:`listing-photo__thumbnails`,"aria-label":`انتخاب تصویر`,children:n.map((e,t)=>(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__thumbnail${t===m?` listing-photo__thumbnail--active`:``}`,onClick:()=>a(t),"aria-label":`نمایش تصویر ${s(t+1)}`,"aria-pressed":t===m,children:C(e,t,`listing-photo__thumbnail-image`)},`${e.url}-${t}`))}),(0,y.jsxs)(`dialog`,{ref:d,className:`listing-photo-viewer`,"aria-label":`نمایش تصاویر ملک`,onClose:()=>c(!1),onKeyDown:e=>{e.key===`ArrowLeft`&&(e.preventDefault(),g(-1)),e.key===`ArrowRight`&&(e.preventDefault(),g(1))},children:[(0,y.jsxs)(`div`,{className:`listing-photo-viewer__bar`,dir:`rtl`,children:[(0,y.jsxs)(`div`,{className:`listing-photo-viewer__heading`,children:[(0,y.jsx)(`strong`,{children:`تصاویر ملک`}),(0,y.jsxs)(`span`,{"aria-live":`polite`,dir:`ltr`,children:[s(m+1),` / `,s(n.length)]})]}),(0,y.jsx)(`button`,{type:`button`,className:`listing-photo-viewer__close`,onClick:()=>c(!1),"aria-label":`بستن نمایش تصاویر`,title:`بستن`,autoFocus:!0,children:(0,y.jsx)(i,{name:`close`,size:22})})]}),(0,y.jsxs)(`div`,{className:`listing-photo-viewer__content`,children:[(0,y.jsx)(`div`,{className:`listing-photo-viewer__swipe`,onPointerDown:_,onPointerUp:b,onPointerCancel:()=>{f.current=null},children:C(h,m,`listing-photo-viewer__image`)}),w]})]})]})}function k(e){let t=e?.property||{},n=e?.amenities||{},r=[],i=[];return n.parking===!1&&r.push(`پارکینگ ندارد`),n.elevator===!1&&Number.isFinite(t.floor)&&t.floor>0?r.push(`طبقه بالای همکف بدون آسانسور`):n.elevator===!1&&r.push(`آسانسور ندارد`),(!Number.isFinite(t.area)||t.area<=0)&&i.push(`متراژ`),Number.isFinite(t.constructionYear)||i.push(`سال ساخت`),Number.isFinite(t.floor)||i.push(`طبقه`),e?.propertyDetails?.deedType?.trim()||i.push(`نوع سند`),typeof n.parking!=`boolean`&&i.push(`وضعیت پارکینگ`),typeof n.elevator!=`boolean`&&i.push(`وضعیت آسانسور`),{highlights:r,missing:i}}function A(e){let t=e?.listing,n=t?.evidence?.comparableCount,r=t?.valuation?.nearbyPricePerMeter,i=t?.asking?.askingPricePerMeter;if(!Number.isInteger(n)||n<5||!Number.isFinite(r)||r<=0||!Number.isFinite(i)||i<=0)return null;let a=i-r;return{sampleCount:n,reference:r,asking:i,difference:a,percent:a/r*100}}var j=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function M(e){if(!e)return`نامشخص`;let t=new Date(e);return Number.isNaN(t.valueOf())?`نامشخص`:j.format(t)}function ne({listing:e,scoreDetail:t,scoreLoading:n}){let{highlights:r,missing:o}=k(e),c=A(t),l=c&&Math.abs(c.percent)>=.05?c.percent>0?`بالاتر`:`پایین‌تر`:null;return(0,y.jsxs)(`section`,{className:`listing-decision`,"aria-labelledby":`listing-decision-title`,children:[(0,y.jsxs)(`div`,{className:`listing-decision__heading`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`span`,{className:`listing-decision__eyebrow`,children:`نگاه سریع`}),(0,y.jsx)(`h2`,{id:`listing-decision-title`,children:`خلاصه بررسی آگهی`})]}),(0,y.jsxs)(`a`,{href:`#owj-specs`,children:[`مشخصات کامل `,(0,y.jsx)(i,{name:`back`,size:15})]})]}),(0,y.jsxs)(`dl`,{className:`listing-decision__facts`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`قیمت کل`}),(0,y.jsx)(`dd`,{children:a(e.pricing?.price)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`قیمت هر متر`}),(0,y.jsx)(`dd`,{children:a(e.pricing?.pricePerMeter)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`وضعیت آگهی`}),(0,y.jsx)(`dd`,{children:g(e.listingEvidence)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`آخرین مشاهده آگهی`}),(0,y.jsx)(`dd`,{children:M(e.lastSeenAt)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`آخرین بررسی جزئیات و قیمت`}),(0,y.jsx)(`dd`,{children:M(e.lifecycle?.detailFetchedAt)})]})]}),(0,y.jsxs)(`div`,{className:`listing-decision__columns`,children:[(0,y.jsxs)(`div`,{className:`listing-decision__column`,children:[(0,y.jsxs)(`h3`,{children:[(0,y.jsx)(i,{name:`alert`,size:17}),` نکات قابل توجه`]}),r.length>0?(0,y.jsx)(`ul`,{className:`listing-decision__notes`,children:r.map(e=>(0,y.jsx)(`li`,{children:e},e))}):(0,y.jsx)(`p`,{children:`مورد مشخصی از اطلاعات موجود شناسایی نشد.`}),o.length>0&&(0,y.jsxs)(`p`,{className:`listing-decision__missing`,children:[(0,y.jsx)(`strong`,{children:`اطلاعات نامشخص:`}),` `,o.join(`، `)]})]}),(0,y.jsxs)(`div`,{className:`listing-decision__column listing-decision__comparison`,children:[(0,y.jsxs)(`h3`,{children:[(0,y.jsx)(i,{name:`trend`,size:17}),` مقایسه قیمت هر متر`]}),n?(0,y.jsx)(`p`,{role:`status`,children:`در حال دریافت تحلیل قیمت…`}):c?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`p`,{className:`listing-decision__result`,children:l?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsxs)(`strong`,{children:[s(Math.round(Math.abs(c.percent)*10)/10),`٪ `,l]}),` `,`از مبنای نمونه‌ها`]}):(0,y.jsx)(`strong`,{children:`تقریباً برابر با مبنای نمونه‌ها`})}),(0,y.jsxs)(`p`,{children:[`قیمت هر متر آگهی در زمان تحلیل:`,` `,(0,y.jsx)(`b`,{children:a(c.asking)})]}),(0,y.jsxs)(`p`,{children:[`میانه وزنی تعدیل‌شده نمونه‌ها:`,` `,(0,y.jsx)(`b`,{children:a(c.reference)})]}),l&&(0,y.jsxs)(`p`,{children:[`اختلاف هر متر:`,` `,(0,y.jsx)(`b`,{children:a(Math.abs(c.difference))})]}),(0,y.jsxs)(`small`,{children:[`بر اساس `,s(c.sampleCount),` آگهی مشابه در تحلیل `,M(t.generatedAt),`. قیمت‌ها پیشنهادی‌اند، نه قیمت معامله قطعی؛ مبنای مقایسه برای تفاوت ویژگی‌های ملک تعدیل شده است.`]}),(0,y.jsxs)(`a`,{href:`#owj-comparables`,children:[`مشاهده نمونه‌ها `,(0,y.jsx)(i,{name:`back`,size:14})]})]}):(0,y.jsx)(`p`,{children:`تحلیل قیمت با حداقل ۵ نمونه مشابه معتبر در دسترس نیست.`})]})]})]})}var N=`/divar/v1/connection`,P={"rate-limited":`تعداد درخواست‌های اتصال زیاد است. یک دقیقه دیگر تلاش کنید.`,loading:`در حال بررسی اتصال به دیوار…`,unavailable:`اتصال حساب دیوار برای این سامانه فعال نیست.`,disconnected:`حساب دیوار متصل نیست.`,connected:`حساب دیوار متصل است.`,expired:`اتصال حساب دیوار منقضی شده است. دوباره حساب را متصل کنید.`,"sign-in-required":`نشست اوج منقضی شده است. برای ورود دوباره همین صفحه را بازخوانی کنید.`,"permission-denied":`مجوز اتصال حساب دیوار تأیید نشد.`,"temporary-failure":`بررسی یا تغییر اتصال دیوار ممکن نشد. دوباره تلاش کنید.`},F={cancelled:`اتصال حساب دیوار لغو شد.`,"authorization-expired":`مهلت درخواست اتصال دیوار تمام شد. دوباره تلاش کنید.`,"permission-denied":P[`permission-denied`],"temporary-failure":P[`temporary-failure`]};async function I(e,t={}){let{signal:n,listingToken:r}=t,i=await fetch(N,{method:e,signal:n,credentials:`same-origin`,cache:`no-store`,headers:{accept:`application/json`,...r?{"content-type":`application/json`}:{}},...r?{body:JSON.stringify({listingToken:r})}:{}});return i.ok?i.json():{status:i.status===429?`rate-limited`:i.status===401?`sign-in-required`:i.status===403?`permission-denied`:`temporary-failure`}}function L({token:e,listingUrl:t}){let[n,r]=(0,v.useState)({status:`loading`}),[i,a]=(0,v.useState)(()=>{let e=new URLSearchParams(window.location.search).get(`divar`);return Object.hasOwn(F,e)?F[e]:``}),[o,s]=(0,v.useState)(!1),[c,l]=(0,v.useState)(0),u=(0,v.useRef)(null);(0,v.useEffect)(()=>()=>u.current?.(),[]),(0,v.useEffect)(()=>{let e=new URL(window.location.href);if(e.searchParams.has(`divar`)){let t=e.searchParams.get(`divar`),n=sessionStorage.getItem(`divar-callback`);if(n&&`BroadcastChannel`in window){sessionStorage.removeItem(`divar-callback`);let e=new BroadcastChannel(n);e.postMessage(t),e.close(),window.close()}e.searchParams.delete(`divar`),window.history.replaceState(window.history.state,``,e)}let t=new AbortController;return I(`GET`,{signal:t.signal}).then(e=>{t.signal.aborted||r(e)}).catch(()=>{t.signal.aborted||r({status:`temporary-failure`})}),()=>t.abort()},[c]),(0,v.useEffect)(()=>{if(n.status!==`connected`)return;let e=Date.parse(n.expiresAt)-Date.now(),t=window.setTimeout(()=>r({status:`expired`}),Math.max(0,e));return()=>window.clearTimeout(t)},[n]);async function d(t){s(!0),a(``);let n,i,o;function c(){clearInterval(o),i?.close(),n?.close(),u.current=null}try{t===`POST`&&`BroadcastChannel`in window&&window.crypto.randomUUID&&(n=window.open(`about:blank`,`_blank`,`popup,width=480,height=720`),n&&(n.opener=null,i=new BroadcastChannel(crypto.randomUUID()),n.sessionStorage.setItem(`divar-callback`,i.name),u.current=c));let d=await I(t,t===`POST`?{listingToken:e}:{});if(t===`POST`&&d.authorizeUrl){let e=new URL(d.authorizeUrl);if(e.origin!==`https://oauth.divar.ir`||e.pathname!==`/oauth2/auth`)throw Error(`Invalid authorization URL`);if(!n){window.location.assign(e.href);return}if(n.closed){c(),a(F.cancelled),s(!1);return}let t=e=>{c(),a(Object.hasOwn(F,e)?F[e]:``),s(!1),l(e=>e+1)};i.onmessage=e=>t(e.data);let r=Date.now()+3e5;o=window.setInterval(()=>{n.closed?t(`cancelled`):Date.now()>=r&&t(`authorization-expired`)},500),n.location.replace(e.href);return}[`temporary-failure`,`rate-limited`].includes(d.status)?a(P[d.status]):r(d)}catch{a(P[`temporary-failure`])}c(),s(!1)}let{status:f}=n,p=f===`connected`;return(0,y.jsxs)(`section`,{className:`owj-divar-connection`,"aria-label":`تماس در دیوار`,children:[(0,y.jsx)(`h2`,{children:`تماس در دیوار`}),(0,y.jsx)(`p`,{children:`نمایش شمارهٔ آگهی‌دهنده در این سامانه در دسترس نیست. گزینه‌های تماس را در خود دیوار بررسی کنید.`}),(0,y.jsxs)(`div`,{className:`owj-divar-connection__actions`,children:[(0,y.jsx)(`a`,{href:t,target:`_blank`,rel:`noreferrer`,children:`باز کردن آگهی در دیوار`}),![`loading`,`unavailable`,`sign-in-required`,`temporary-failure`,`permission-denied`].includes(f)&&(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`button`,{type:`button`,disabled:o,onClick:()=>void d(`POST`),children:p||f===`expired`?`اتصال دوباره به دیوار`:`اتصال حساب دیوار`}),(p||f===`expired`)&&(0,y.jsx)(`button`,{type:`button`,disabled:o,onClick:()=>void d(`DELETE`),children:`قطع اتصال`})]}),f===`sign-in-required`&&(0,y.jsx)(`button`,{type:`button`,onClick:()=>window.location.reload(),children:`بازخوانی صفحه`}),f===`temporary-failure`&&(0,y.jsx)(`button`,{type:`button`,onClick:()=>{r({status:`loading`}),l(e=>e+1)},children:`تلاش دوباره`})]}),(0,y.jsx)(`p`,{role:`status`,children:o?`در حال انجام درخواست…`:[P[f],i].filter(Boolean).join(` `)})]})}var R=`https://divar.ir`;function z(e){if(!e)return null;try{let t=new URL(e,R),n=t.pathname.split(`/`).filter(Boolean);return t.hostname!==`divar.ir`&&!t.hostname.endsWith(`.divar.ir`)||n[0]!==`v`||n.length<2||!n.at(-1)?null:`${R}/${n.map(e=>encodeURIComponent(decodeURIComponent(e))).join(`/`)}`}catch{return null}}function B(e){let t=z(e);if(!t)return null;try{return decodeURIComponent(new URL(t).pathname.split(`/`).filter(Boolean).at(-1))}catch{return null}}var V=864e5,H=(e,t)=>{if(!e)return null;let n=new Date(e);return Number.isFinite(n.getTime())&&n.getTime()<=t.getTime()+3e5?n:null};function U(e){let t=e?.lifecycle||{};return([`not-seen`,`possibly-removed`].includes(t.status)||t.status===`removed`&&t.removalReason===`repeated-absence`)&&t.lastReconciledCycleId||t.lastConfirmedRunId||null}function W(e={},t,n=null,r=new Date){let i=e.lifecycle||{},a=H(i.detailFetchedAt,r),o=H(e.lastSeenAt,r),s=H(i.lastContentChangedAt,r),c=H(e.firstSeenAt,r),l=s&&c&&s.getTime()<=c.getTime()?null:s,u=H(t?.generatedAt,r),d=`unknown`;i.status===`removed`?d=i.removalReason===`policy`?`excluded`:i.removalReason===`repeated-absence`?`possibly-removed`:`unknown`:[`not-seen`,`possibly-removed`].includes(i.status)?d=`needs-review`:i.status===`active`&&(d=a&&r-a<=14*V?`active`:`needs-review`);let f=n?.snapshot?.completeness?.status,p=[`complete`,`partial`,`failed`,`stopped`,`running`].includes(f)?f:[`starting`,`discovering`,`processing`].includes(n?.status)?`running`:[`failed`,`stopped`].includes(n?.status)?n.status:`unknown`,m=Number.isFinite(t?.recommendation)?t.recommendation:null,h=Number.isFinite(t?.confidence)&&t.confidence>=0&&t.confidence<=100?t.confidence:null,g=t===void 0,_=t===null&&e.quality?.outcome!==`history-only`,v=e.quality?.outcome===`history-only`||!g&&!_&&(m===null||h===null),y=!u||!a||r-u>30*V||r-a>14*V||l&&u&&l>u;return{availability:d,lastSeenAt:o?.toISOString()||null,lastDetailCheckAt:a?.toISOString()||null,lastObservedChangeAt:l?.toISOString()||null,run:{id:U(e),completeness:p,failedDetails:Number.isFinite(n?.snapshot?.completeness?.failedDetails)?n.snapshot.completeness.failedDetails:null},score:{status:v?`insufficient-data`:g?`unavailable`:_?`not-scored`:y?`stale`:`available`,recommendation:v||g||_?null:m,confidence:v||g||_?null:h,generatedAt:u?.toISOString()||null,explanations:Array.isArray(t?.snapshot?.explanations)?t.snapshot.explanations.filter(e=>typeof e==`string`).slice(0,2).map(e=>e.slice(0,240)):[]}}}var G={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`,unknown:`نامشخص`},re={deedType:`نوع سند`,buildingDirection:`جهت ساختمان`,unitPosition:`موقعیت واحد`,propertyType:`نوع ملک`,buildingCondition:`وضعیت بنا`,heating:`گرمایش`,cooling:`سرمایش`},K={"strong-value":`فرصت خرید بسیار خوب`,promising:`ارزش بررسی دارد`,fair:`قیمت نسبتاً منصفانه`,"weak-value":`ارزش خرید پایین`};function q(e){return e==null||typeof e!=`string`&&typeof e!=`number`?e:String(e).replace(/[0-9\u0660-\u0669]/g,e=>{let t=e.charCodeAt(0),n=t>=1632?t-1632:t-48;return String.fromCharCode(1776+n)})}var J=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeZone:`Asia/Tehran`}),Y=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function ie(e,t){let n=e?.at||e?.text||t,r=e?.source===`first-seen-fallback`||!e?.at&&!e?.text&&t;if(!n)return`زمان ثبت در منبع درج نشده است`;if(typeof n==`string`&&/^\d{4}-\d{2}-\d{2}(?:T|\s|$)/.test(n)){let e=new Date(n);if(!Number.isNaN(e.valueOf())){let t=/[T\s]\d{2}:\d{2}/.test(n)?Y.format(e):J.format(e);return r?`اولین مشاهده: ${t}`:`زمان انتشار: ${t}`}}return q(n)}function ae(e){let t=Number.isFinite(e.routeDistanceMeters)?e.routeDistanceMeters:e.distanceMeters,n=Number.isFinite(e.routeDurationSeconds)?Math.max(1,Math.round(e.routeDurationSeconds/60)):null;return{distance:`${s(t)} متر`,duration:n===null?null:`${s(n)} دقیقه پیاده`}}var X=`
========
import{i as e,n as t,o as n,t as r}from"./index-ufKjKxwu.js";import{a as i,c as a,f as o,l as s,n as c,p as l,s as u,t as d}from"./shared-BDZbk6LB.js";import{n as f,t as p}from"./ListingAssignment-BuNPCi1_.js";import{t as m}from"./listingLabels-PK19Am7l.js";import{n as h,r as g,t as _}from"./scoreExplanation-D9JgVose.js";var v=n(),y=e(),b=`https://static.neshan.org/sdk/maplibre/styles/light.json`,x;function S(){return x||=r(()=>import(`./neshan-maplibre-sdk-CW35iM0t.js`).then(e=>e.default),[]),x}function C(e){return Number.isFinite(e?.latitude)&&Number.isFinite(e?.longitude)}function w(e,t){let n=document.createElement(`button`);return n.type=`button`,n.className=`neshan-place-marker neshan-place-marker--${e}`,n.textContent=e===`property`?`ملک`:e===`metro`?`م`:`ا`,n.setAttribute(`aria-label`,t),n.title=t,n}function T(e,t){let n=document.createElement(`div`);n.className=`neshan-map-popup`;let r=document.createElement(`strong`);r.textContent=e;let i=document.createElement(`span`);return i.textContent=t,n.append(r,i),n}function E(e){if(Number.isFinite(e.routeDurationSeconds)){let t=Math.max(1,Math.round(e.routeDurationSeconds/60));return`${s(e.routeDistanceMeters)} متر · ${s(t)} دقیقه پیاده`}return`${s(e.distanceMeters)} متر`}function ee({coordinates:e,places:t=[]}){let n=(0,v.useRef)(null),r=(0,v.useRef)(null),i=(0,v.useRef)(null),[a,o]=(0,v.useState)(!1),[s,c]=(0,v.useState)(`idle`),[l,u]=(0,v.useState)(``);return(0,v.useEffect)(()=>{if(!C(e)||a||!n.current||!(`IntersectionObserver`in window))return;let t=new IntersectionObserver(e=>{e.some(e=>e.isIntersecting)&&(o(!0),t.disconnect())},{rootMargin:`320px 0px`});return t.observe(n.current),()=>t.disconnect()},[e?.latitude,e?.longitude,a]),(0,v.useEffect)(()=>{if(!C(e)||!a)return;let n=new AbortController,o=!1;return c(`loading`),u(``),Promise.all([S(),fetch(`/map-config`,{signal:n.signal,headers:{accept:`application/json`}}).then(async e=>{let t=await e.json();if(!e.ok)throw Error(`HTTP ${e.status}`);return t})]).then(([n,a])=>{if(o||!r.current)return;if(!a.key)throw Error(`کلید عمومی نقشه نشان تنظیم نشده است.`);i.current?.remove();let s=[e.longitude,e.latitude],l=new n.Map({container:r.current,style:b,center:s,zoom:15,minZoom:2,maxZoom:21,trackResize:!0,apiKey:a.key,logoPosition:`bottom-left`,copyRightPosition:`bottom-right`});l.addControl(new n.NavigationControl({showCompass:!1}),`top-left`);let d=new n.LngLatBounds(s,s),f=new n.Popup({offset:22}).setDOMContent(T(`موقعیت تقریبی ملک`,`مختصات عمومی ذخیره‌شده برای آگهی`));new n.Marker({element:w(`property`,`موقعیت تقریبی ملک`),anchor:`bottom`}).setLngLat(s).setPopup(f).addTo(l);for(let e of t.filter(e=>C(e.coordinates))){let t=e.category===`metro-station`?`metro`:`bus`,r=[e.coordinates.longitude,e.coordinates.latitude],i=`${e.title}، ${E(e)}`;new n.Marker({element:w(t,i),anchor:`bottom`}).setLngLat(r).setPopup(new n.Popup({offset:18}).setDOMContent(T(e.title,E(e)))).addTo(l),d.extend(r)}t.some(e=>C(e.coordinates))&&l.fitBounds(d,{padding:54,maxZoom:16,duration:0}),l.once(`load`,()=>{o||c(`ready`)}),l.on(`error`,e=>{!o&&e?.error&&u(`بخشی از داده‌های نقشه نشان بارگذاری نشد.`)}),i.current=l}).catch(e=>{!o&&e.name!==`AbortError`&&(c(`error`),u(e.message))}),()=>{o=!0,n.abort(),i.current?.remove(),i.current=null}},[e?.latitude,e?.longitude,t,a]),C(e)?(0,y.jsx)(`div`,{className:`listing-map-shell`,ref:n,children:a?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`div`,{className:`listing-map`,ref:r,"aria-label":`نقشه موقعیت تقریبی ملک، مترو و ایستگاه اتوبوس`}),s===`loading`&&(0,y.jsx)(`p`,{className:`listing-map-loading`,role:`status`,children:`در حال بارگذاری نقشه نشان…`}),l&&(0,y.jsx)(`p`,{className:`listing-map-error`,role:`alert`,children:l}),(0,y.jsxs)(`div`,{className:`listing-map-legend`,"aria-label":`راهنمای نشانگرهای نقشه`,children:[(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-property`}),`ملک`]}),(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-metro`}),`مترو`]}),(0,y.jsxs)(`span`,{children:[(0,y.jsx)(`i`,{className:`legend-bus`}),`اتوبوس`]})]})]}):(0,y.jsxs)(`div`,{className:`listing-map-deferred`,"aria-label":`پیش‌نمایش نقشه موقعیت تقریبی ملک`,children:[(0,y.jsx)(`span`,{"aria-hidden":`true`,children:`⌖`}),(0,y.jsx)(`strong`,{children:`نقشه در زمان نیاز بارگذاری می‌شود`}),(0,y.jsx)(`small`,{children:`برای کاهش مصرف اینترنت، فایل نقشه تا رسیدن شما به این بخش دریافت نمی‌شود.`}),(0,y.jsx)(`button`,{type:`button`,onClick:()=>o(!0),children:`نمایش نقشه`})]})}):(0,y.jsx)(`div`,{className:`listing-map-empty`,children:`مختصات عمومی برای این آگهی موجود نیست.`})}function D(e,t,n){return t<=1?0:(Math.max(0,Math.min(e,t-1))+n+t)%t}function O(e,t){let n=t.x-e.x,r=t.y-e.y;return Math.abs(n)<45||Math.abs(n)<Math.abs(r)*1.3?0:n<0?1:-1}function te({images:e,title:t}){let n=(0,v.useMemo)(()=>Array.isArray(e)?e.filter(e=>typeof e?.url==`string`&&e.url.trim()):[],[e]),[r,a]=(0,v.useState)(0),[o,c]=(0,v.useState)(!1),[l,u]=(0,v.useState)({}),d=(0,v.useRef)(null),f=(0,v.useRef)(null),p=(0,v.useRef)(0),m=Math.min(r,Math.max(n.length-1,0)),h=n[m],g=(0,v.useCallback)(e=>{n.length<2||a(t=>D(t,n.length,e))},[n.length]);(0,v.useEffect)(()=>{if(!o||!n.length)return;let e=d.current;if(!e)return;let t=document.body.style.overflow,r=document.activeElement;return document.body.style.overflow=`hidden`,e.open||e.showModal(),()=>{e.open&&e.close(),document.body.style.overflow=t,r instanceof HTMLElement&&r.isConnected&&r.focus()}},[o,n.length]);let _=e=>{(e.pointerType!==`mouse`||e.button===0)&&(f.current={x:e.clientX,y:e.clientY,id:e.pointerId},e.currentTarget.setPointerCapture?.(e.pointerId))},b=e=>{let t=f.current;if(f.current=null,!t||t.id!==e.pointerId)return;let n=O(t,{x:e.clientX,y:e.clientY});n&&(p.current=Date.now()+500,g(n))},x=e=>u(t=>t[e]?t:{...t,[e]:!0}),S=(e,n)=>e.alt||`تصویر ${s(n+1)} ${t||`آگهی`}`;if(!h)return null;let C=(e,t,n)=>l[e.url]?(0,y.jsx)(`span`,{className:`${n} listing-photo__unavailable`,children:`تصویر در دسترس نیست`}):(0,y.jsx)(`img`,{className:n,src:e.url,alt:S(e,t),draggable:`false`,loading:n===`listing-photo__thumbnail-image`?`lazy`:`eager`,referrerPolicy:`no-referrer`,onError:()=>x(e.url)}),w=n.length>1&&(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--left`,onClick:()=>g(-1),"aria-label":`تصویر قبلی`,title:`تصویر قبلی`,children:(0,y.jsx)(i,{name:`back`,size:21})}),(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__arrow listing-photo__arrow--right`,onClick:()=>g(1),"aria-label":`تصویر بعدی`,title:`تصویر بعدی`,children:(0,y.jsx)(i,{name:`arrow`,size:21})})]});return(0,y.jsxs)(`section`,{className:`listing-photo`,"aria-label":`تصاویر آگهی`,children:[(0,y.jsxs)(`div`,{className:`listing-photo__header`,children:[(0,y.jsx)(`h2`,{children:`تصاویر ملک`}),(0,y.jsxs)(`span`,{children:[s(n.length),` تصویر`]})]}),(0,y.jsxs)(`div`,{className:`listing-photo__stage`,children:[(0,y.jsxs)(`button`,{type:`button`,className:`listing-photo__open`,onPointerDown:_,onPointerUp:b,onPointerCancel:()=>{f.current=null},onClick:()=>{Date.now()>=p.current&&c(!0)},"aria-label":`نمایش بزرگ تصویر ${s(m+1)} از ${s(n.length)}`,title:`نمایش بزرگ تصویر`,children:[C(h,m,`listing-photo__image`),(0,y.jsx)(`span`,{className:`listing-photo__expand`,"aria-hidden":`true`,children:(0,y.jsx)(i,{name:`expand`,size:18})})]}),w,(0,y.jsxs)(`span`,{className:`listing-photo__counter`,"aria-live":`polite`,dir:`ltr`,children:[s(m+1),` / `,s(n.length)]})]}),n.length>1&&(0,y.jsx)(`div`,{className:`listing-photo__thumbnails`,"aria-label":`انتخاب تصویر`,children:n.map((e,t)=>(0,y.jsx)(`button`,{type:`button`,className:`listing-photo__thumbnail${t===m?` listing-photo__thumbnail--active`:``}`,onClick:()=>a(t),"aria-label":`نمایش تصویر ${s(t+1)}`,"aria-pressed":t===m,children:C(e,t,`listing-photo__thumbnail-image`)},`${e.url}-${t}`))}),(0,y.jsxs)(`dialog`,{ref:d,className:`listing-photo-viewer`,"aria-label":`نمایش تصاویر ملک`,onClose:()=>c(!1),onKeyDown:e=>{e.key===`ArrowLeft`&&(e.preventDefault(),g(-1)),e.key===`ArrowRight`&&(e.preventDefault(),g(1))},children:[(0,y.jsxs)(`div`,{className:`listing-photo-viewer__bar`,dir:`rtl`,children:[(0,y.jsxs)(`div`,{className:`listing-photo-viewer__heading`,children:[(0,y.jsx)(`strong`,{children:`تصاویر ملک`}),(0,y.jsxs)(`span`,{"aria-live":`polite`,dir:`ltr`,children:[s(m+1),` / `,s(n.length)]})]}),(0,y.jsx)(`button`,{type:`button`,className:`listing-photo-viewer__close`,onClick:()=>c(!1),"aria-label":`بستن نمایش تصاویر`,title:`بستن`,autoFocus:!0,children:(0,y.jsx)(i,{name:`close`,size:22})})]}),(0,y.jsxs)(`div`,{className:`listing-photo-viewer__content`,children:[(0,y.jsx)(`div`,{className:`listing-photo-viewer__swipe`,onPointerDown:_,onPointerUp:b,onPointerCancel:()=>{f.current=null},children:C(h,m,`listing-photo-viewer__image`)}),w]})]})]})}function k(e){let t=e?.property||{},n=e?.amenities||{},r=[],i=[];return n.parking===!1&&r.push(`پارکینگ ندارد`),n.elevator===!1&&Number.isFinite(t.floor)&&t.floor>0?r.push(`طبقه بالای همکف بدون آسانسور`):n.elevator===!1&&r.push(`آسانسور ندارد`),(!Number.isFinite(t.area)||t.area<=0)&&i.push(`متراژ`),Number.isFinite(t.constructionYear)||i.push(`سال ساخت`),Number.isFinite(t.floor)||i.push(`طبقه`),e?.propertyDetails?.deedType?.trim()||i.push(`نوع سند`),typeof n.parking!=`boolean`&&i.push(`وضعیت پارکینگ`),typeof n.elevator!=`boolean`&&i.push(`وضعیت آسانسور`),{highlights:r,missing:i}}function A(e){let t=e?.listing,n=t?.evidence?.comparableCount,r=t?.valuation?.nearbyPricePerMeter,i=t?.asking?.askingPricePerMeter;if(!Number.isInteger(n)||n<5||!Number.isFinite(r)||r<=0||!Number.isFinite(i)||i<=0)return null;let a=i-r;return{sampleCount:n,reference:r,asking:i,difference:a,percent:a/r*100}}var j=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function M(e){if(!e)return`نامشخص`;let t=new Date(e);return Number.isNaN(t.valueOf())?`نامشخص`:j.format(t)}function ne({listing:e,scoreDetail:t,scoreLoading:n}){let{highlights:r,missing:o}=k(e),c=A(t),l=c&&Math.abs(c.percent)>=.05?c.percent>0?`بالاتر`:`پایین‌تر`:null;return(0,y.jsxs)(`section`,{className:`listing-decision`,"aria-labelledby":`listing-decision-title`,children:[(0,y.jsxs)(`div`,{className:`listing-decision__heading`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`span`,{className:`listing-decision__eyebrow`,children:`نگاه سریع`}),(0,y.jsx)(`h2`,{id:`listing-decision-title`,children:`خلاصه بررسی آگهی`})]}),(0,y.jsxs)(`a`,{href:`#owj-specs`,children:[`مشخصات کامل `,(0,y.jsx)(i,{name:`back`,size:15})]})]}),(0,y.jsxs)(`dl`,{className:`listing-decision__facts`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`قیمت کل`}),(0,y.jsx)(`dd`,{children:a(e.pricing?.price)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`قیمت هر متر`}),(0,y.jsx)(`dd`,{children:a(e.pricing?.pricePerMeter)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`وضعیت آگهی`}),(0,y.jsx)(`dd`,{children:g(e.listingEvidence)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`آخرین مشاهده آگهی`}),(0,y.jsx)(`dd`,{children:M(e.lastSeenAt)})]}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:`آخرین بررسی جزئیات و قیمت`}),(0,y.jsx)(`dd`,{children:M(e.lifecycle?.detailFetchedAt)})]})]}),(0,y.jsxs)(`div`,{className:`listing-decision__columns`,children:[(0,y.jsxs)(`div`,{className:`listing-decision__column`,children:[(0,y.jsxs)(`h3`,{children:[(0,y.jsx)(i,{name:`alert`,size:17}),` نکات قابل توجه`]}),r.length>0?(0,y.jsx)(`ul`,{className:`listing-decision__notes`,children:r.map(e=>(0,y.jsx)(`li`,{children:e},e))}):(0,y.jsx)(`p`,{children:`مورد مشخصی از اطلاعات موجود شناسایی نشد.`}),o.length>0&&(0,y.jsxs)(`p`,{className:`listing-decision__missing`,children:[(0,y.jsx)(`strong`,{children:`اطلاعات نامشخص:`}),` `,o.join(`، `)]})]}),(0,y.jsxs)(`div`,{className:`listing-decision__column listing-decision__comparison`,children:[(0,y.jsxs)(`h3`,{children:[(0,y.jsx)(i,{name:`trend`,size:17}),` مقایسه قیمت هر متر`]}),n?(0,y.jsx)(`p`,{role:`status`,children:`در حال دریافت تحلیل قیمت…`}):c?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`p`,{className:`listing-decision__result`,children:l?(0,y.jsxs)(y.Fragment,{children:[(0,y.jsxs)(`strong`,{children:[s(Math.round(Math.abs(c.percent)*10)/10),`٪ `,l]}),` `,`از مبنای نمونه‌ها`]}):(0,y.jsx)(`strong`,{children:`تقریباً برابر با مبنای نمونه‌ها`})}),(0,y.jsxs)(`p`,{children:[`قیمت هر متر آگهی در زمان تحلیل:`,` `,(0,y.jsx)(`b`,{children:a(c.asking)})]}),(0,y.jsxs)(`p`,{children:[`میانه وزنی تعدیل‌شده نمونه‌ها:`,` `,(0,y.jsx)(`b`,{children:a(c.reference)})]}),l&&(0,y.jsxs)(`p`,{children:[`اختلاف هر متر:`,` `,(0,y.jsx)(`b`,{children:a(Math.abs(c.difference))})]}),(0,y.jsxs)(`small`,{children:[`بر اساس `,s(c.sampleCount),` آگهی مشابه در تحلیل `,M(t.generatedAt),`. قیمت‌ها پیشنهادی‌اند، نه قیمت معامله قطعی؛ مبنای مقایسه برای تفاوت ویژگی‌های ملک تعدیل شده است.`]}),(0,y.jsxs)(`a`,{href:`#owj-comparables`,children:[`مشاهده نمونه‌ها `,(0,y.jsx)(i,{name:`back`,size:14})]})]}):(0,y.jsx)(`p`,{children:`تحلیل قیمت با حداقل ۵ نمونه مشابه معتبر در دسترس نیست.`})]})]})]})}var N=`/divar/v1/connection`,P={loading:`در حال بررسی اتصال به دیوار…`,unavailable:`اتصال حساب دیوار برای این سامانه فعال نیست.`,disconnected:`حساب دیوار متصل نیست.`,connected:`حساب دیوار متصل است.`,expired:`اتصال حساب دیوار منقضی شده است. دوباره حساب را متصل کنید.`,"sign-in-required":`نشست اوج ملک منقضی شده است. برای ورود دوباره همین صفحه را بازخوانی کنید.`,"permission-denied":`مجوز اتصال حساب دیوار تأیید نشد.`,"temporary-failure":`بررسی یا تغییر اتصال دیوار ممکن نشد. دوباره تلاش کنید.`},F={cancelled:`اتصال حساب دیوار لغو شد.`,"authorization-expired":`مهلت درخواست اتصال دیوار تمام شد. دوباره تلاش کنید.`,"permission-denied":P[`permission-denied`],"temporary-failure":P[`temporary-failure`]};async function I(e,t={}){let{signal:n,listingToken:r}=t,i=await fetch(N,{method:e,signal:n,credentials:`same-origin`,cache:`no-store`,headers:{accept:`application/json`,...r?{"content-type":`application/json`}:{}},...r?{body:JSON.stringify({listingToken:r})}:{}});return i.ok?i.json():{status:i.status===401?`sign-in-required`:i.status===403?`permission-denied`:`temporary-failure`}}function L({token:e,listingUrl:t}){let[n,r]=(0,v.useState)({status:`loading`}),[i,a]=(0,v.useState)(()=>{let e=new URLSearchParams(window.location.search).get(`divar`);return Object.hasOwn(F,e)?F[e]:``}),[o,s]=(0,v.useState)(!1),[c,l]=(0,v.useState)(0);(0,v.useEffect)(()=>{let e=new URL(window.location.href);e.searchParams.has(`divar`)&&(e.searchParams.delete(`divar`),window.history.replaceState(window.history.state,``,e));let t=new AbortController;return I(`GET`,{signal:t.signal}).then(e=>{t.signal.aborted||r(e)}).catch(()=>{t.signal.aborted||r({status:`temporary-failure`})}),()=>t.abort()},[c]),(0,v.useEffect)(()=>{if(n.status!==`connected`)return;let e=Date.parse(n.expiresAt)-Date.now(),t=window.setTimeout(()=>r({status:`expired`}),Math.max(0,e));return()=>window.clearTimeout(t)},[n]);async function u(t){s(!0),a(``);try{let n=await I(t,t===`POST`?{listingToken:e}:{});if(t===`POST`&&n.authorizeUrl){let e=new URL(n.authorizeUrl);if(e.origin!==`https://oauth.divar.ir`||e.pathname!==`/oauth2/auth`)throw Error(`Invalid authorization URL`);window.location.assign(e.href);return}n.status===`temporary-failure`?a(P[`temporary-failure`]):r(n)}catch{a(P[`temporary-failure`])}s(!1)}let{status:d}=n,f=d===`connected`;return(0,y.jsxs)(`section`,{className:`owj-divar-connection`,"aria-label":`تماس در دیوار`,children:[(0,y.jsx)(`h2`,{children:`تماس در دیوار`}),(0,y.jsx)(`p`,{children:`نمایش شمارهٔ آگهی‌دهنده در این سامانه در دسترس نیست. گزینه‌های تماس را در خود دیوار بررسی کنید.`}),(0,y.jsxs)(`div`,{className:`owj-divar-connection__actions`,children:[(0,y.jsx)(`a`,{href:t,target:`_blank`,rel:`noreferrer`,children:`باز کردن آگهی در دیوار`}),![`loading`,`unavailable`,`sign-in-required`,`temporary-failure`,`permission-denied`].includes(d)&&(0,y.jsxs)(y.Fragment,{children:[(0,y.jsx)(`button`,{type:`button`,disabled:o,onClick:()=>void u(`POST`),children:f||d===`expired`?`اتصال دوباره به دیوار`:`اتصال حساب دیوار`}),(f||d===`expired`)&&(0,y.jsx)(`button`,{type:`button`,disabled:o,onClick:()=>void u(`DELETE`),children:`قطع اتصال`})]}),d===`sign-in-required`&&(0,y.jsx)(`button`,{type:`button`,onClick:()=>window.location.reload(),children:`بازخوانی صفحه`}),d===`temporary-failure`&&(0,y.jsx)(`button`,{type:`button`,onClick:()=>{r({status:`loading`}),l(e=>e+1)},children:`تلاش دوباره`})]}),(0,y.jsx)(`p`,{role:`status`,children:o?`در حال انجام درخواست…`:[P[d],i].filter(Boolean).join(` `)})]})}var R=`https://divar.ir`;function z(e){if(!e)return null;try{let t=new URL(e,R),n=t.pathname.split(`/`).filter(Boolean);return t.hostname!==`divar.ir`&&!t.hostname.endsWith(`.divar.ir`)||n[0]!==`v`||n.length<2||!n.at(-1)?null:`${R}/${n.map(e=>encodeURIComponent(decodeURIComponent(e))).join(`/`)}`}catch{return null}}function B(e){let t=z(e);if(!t)return null;try{return decodeURIComponent(new URL(t).pathname.split(`/`).filter(Boolean).at(-1))}catch{return null}}var V=864e5,H=(e,t)=>{if(!e)return null;let n=new Date(e);return Number.isFinite(n.getTime())&&n.getTime()<=t.getTime()+3e5?n:null};function U(e){let t=e?.lifecycle||{};return([`not-seen`,`possibly-removed`].includes(t.status)||t.status===`removed`&&t.removalReason===`repeated-absence`)&&t.lastReconciledCycleId||t.lastConfirmedRunId||null}function W(e={},t,n=null,r=new Date){let i=e.lifecycle||{},a=H(i.detailFetchedAt,r),o=H(e.lastSeenAt,r),s=H(i.lastContentChangedAt,r),c=H(e.firstSeenAt,r),l=s&&c&&s.getTime()<=c.getTime()?null:s,u=H(t?.generatedAt,r),d=`unknown`;i.status===`removed`?d=i.removalReason===`policy`?`excluded`:i.removalReason===`repeated-absence`?`possibly-removed`:`unknown`:[`not-seen`,`possibly-removed`].includes(i.status)?d=`needs-review`:i.status===`active`&&(d=a&&r-a<=14*V?`active`:`needs-review`);let f=n?.snapshot?.completeness?.status,p=[`complete`,`partial`,`failed`,`stopped`,`running`].includes(f)?f:[`starting`,`discovering`,`processing`].includes(n?.status)?`running`:[`failed`,`stopped`].includes(n?.status)?n.status:`unknown`,m=Number.isFinite(t?.recommendation)?t.recommendation:null,h=Number.isFinite(t?.confidence)&&t.confidence>=0&&t.confidence<=100?t.confidence:null,g=t===void 0,_=t===null&&e.quality?.outcome!==`history-only`,v=e.quality?.outcome===`history-only`||!g&&!_&&(m===null||h===null),y=!u||!a||r-u>30*V||r-a>14*V||l&&u&&l>u;return{availability:d,lastSeenAt:o?.toISOString()||null,lastDetailCheckAt:a?.toISOString()||null,lastObservedChangeAt:l?.toISOString()||null,run:{id:U(e),completeness:p,failedDetails:Number.isFinite(n?.snapshot?.completeness?.failedDetails)?n.snapshot.completeness.failedDetails:null},score:{status:v?`insufficient-data`:g?`unavailable`:_?`not-scored`:y?`stale`:`available`,recommendation:v||g||_?null:m,confidence:v||g||_?null:h,generatedAt:u?.toISOString()||null,explanations:Array.isArray(t?.snapshot?.explanations)?t.snapshot.explanations.filter(e=>typeof e==`string`).slice(0,2).map(e=>e.slice(0,240)):[]}}}var G={personal:`فایل شخصی`,"real-estate-business":`مشاور املاک`,unknown:`نامشخص`},re={deedType:`نوع سند`,buildingDirection:`جهت ساختمان`,unitPosition:`موقعیت واحد`,propertyType:`نوع ملک`,buildingCondition:`وضعیت بنا`,heating:`گرمایش`,cooling:`سرمایش`},K={"strong-value":`فرصت خرید بسیار خوب`,promising:`ارزش بررسی دارد`,fair:`قیمت نسبتاً منصفانه`,"weak-value":`ارزش خرید پایین`};function q(e){return e==null||typeof e!=`string`&&typeof e!=`number`?e:String(e).replace(/[0-9\u0660-\u0669]/g,e=>{let t=e.charCodeAt(0),n=t>=1632?t-1632:t-48;return String.fromCharCode(1776+n)})}var J=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeZone:`Asia/Tehran`}),Y=new Intl.DateTimeFormat(`fa-IR-u-ca-persian`,{dateStyle:`medium`,timeStyle:`short`,timeZone:`Asia/Tehran`});function ie(e,t){let n=e?.at||e?.text||t,r=e?.source===`first-seen-fallback`||!e?.at&&!e?.text&&t;if(!n)return`زمان ثبت در منبع درج نشده است`;if(typeof n==`string`&&/^\d{4}-\d{2}-\d{2}(?:T|\s|$)/.test(n)){let e=new Date(n);if(!Number.isNaN(e.valueOf())){let t=/[T\s]\d{2}:\d{2}/.test(n)?Y.format(e):J.format(e);return r?`اولین مشاهده: ${t}`:`زمان انتشار: ${t}`}}return q(n)}function ae(e){let t=Number.isFinite(e.routeDistanceMeters)?e.routeDistanceMeters:e.distanceMeters,n=Number.isFinite(e.routeDurationSeconds)?Math.max(1,Math.round(e.routeDurationSeconds/60)):null;return{distance:`${s(t)} متر`,duration:n===null?null:`${s(n)} دقیقه پیاده`}}var X=`
>>>>>>>> 8c66b620d1c5265cb04f7c547fcc6c151ead4ba7:public/assets/SavedListingDetailPage-B4EvXmte.js
/* All presentation rules are intentionally embedded in SavedListingDetailPage.jsx.
   They are scoped to .owj-detail-page to avoid affecting other OWJ screens. */
.owj-detail-page {
  min-height: 100svh;
  min-width: 0;
  background: ${u.bg};
  color: ${u.text};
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
  color: ${u.textMuted};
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
  color: ${u.textSec};
  transition: color .18s ease;
}
.owj-detail-page .saved-detail-breadcrumb a:hover { color: ${u.primary}; }
.owj-detail-page .saved-detail-breadcrumb span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  color: ${u.text};
}
.owj-detail-page .saved-detail-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 365px);
  gap: clamp(20px, 3vw, 40px);
  align-items: start;
  padding: clamp(22px, 3vw, 38px);
  margin: 0 0 20px;
  background: ${u.surface};
  border: 1px solid ${u.border};
  border-radius: 24px;
  box-shadow: ${u.shadow};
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
  background: ${u.primary};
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
  border: 1px solid ${u.borderMed};
  border-radius: 999px;
  background: ${u.raised};
  color: ${u.textSec};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.65;
  white-space: normal;
  overflow-wrap: anywhere;
}
.owj-detail-page .status-pill--active {
  background: ${u.secondaryBg};
  color: ${u.secondaryDark};
  border-color: ${u.secondaryBg2};
}
.owj-detail-page .score-tag {
  background: ${u.primaryBg};
  color: ${u.primary};
  border-color: ${u.primaryBg2};
}
.owj-detail-page .score-tag--strong-value {
  background: ${u.greenBg}; color: ${u.green}; border-color: ${u.greenBg2};
}
.owj-detail-page .score-tag--fair,
.owj-detail-page .score-tag--weak-value {
  background: ${u.orangeBg}; color: ${u.orange}; border-color: ${u.orangeBg2};
}
.owj-detail-page .score-tag--scenario {
  background: ${u.raised}; color: ${u.textSec}; border-color: ${u.border};
}
.owj-detail-page .saved-detail-hero h1 {
  max-width: 760px;
  margin: 0 0 13px;
  color: ${u.text};
  font-size: clamp(23px, 3vw, 35px);
  font-weight: 900;
  letter-spacing: -.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-description__text {
  margin: 0;
  max-width: 750px;
  color: ${u.textSec};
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
  color: ${u.primary};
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
  border-top: 1px solid ${u.border};
}
.owj-detail-page .saved-detail-highlights > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px;
  background: ${u.raised};
  border: 1px solid ${u.border};
  border-radius: 12px;
  font-size: 12px;
  color: ${u.textSec};
}
.owj-detail-page .saved-detail-highlights strong {
  font-size: 13px; color: ${u.text}; font-weight: 800;
}
.owj-detail-page .saved-detail-price {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 11px;
  align-self: stretch;
  padding: 24px 21px;
  border-radius: 20px;
  background: ${u.raised};
  border: 1px solid ${u.borderMed};
}
.owj-detail-page .saved-detail-price > span {
  color: ${u.textMuted}; font-size: 12px; font-weight: 650;
}
.owj-detail-page .saved-detail-price > strong {
  color: ${u.text};
  font-size: clamp(25px, 2.3vw, 31px);
  font-weight: 900;
  line-height: 1.65;
  letter-spacing: -.55px;
  overflow-wrap: anywhere;
}
.owj-detail-page .saved-detail-price > small {
  color: ${u.textSec};
  font-size: 12px;
  line-height: 1.9;
  padding-bottom: 19px;
  margin-bottom: 6px;
  border-bottom: 1px solid ${u.borderMed};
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
  background: ${u.primary};
  border: 1px solid ${u.primary};
  color: #fff;
}
.owj-detail-page .saved-detail-price > a:hover { background: ${u.primaryLight}; transform: translateY(-1px); }
.owj-detail-page .saved-detail-price > button {
  order: 1;
  background: ${u.surface};
  border: 1px solid ${u.borderLight};
  color: ${u.text};
}
.owj-detail-page .saved-detail-price > button:hover:not(:disabled) { background: ${u.surfaceHover}; }
.owj-detail-page :where(.saved-detail-price button, .nearby-refresh):disabled {
  opacity: .58; cursor: not-allowed;
}
.owj-detail-page .saved-refetch-status {
  order: 2;
  margin: 0;
  color: ${u.textSec};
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
  border: 1px solid ${u.borderMed};
  background: ${u.surface};
  color: ${u.textSec};
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
  transition: color .18s ease, background .18s ease, border-color .18s ease;
}
.owj-detail-page .saved-detail-jumps a:hover,
.owj-detail-page .saved-detail-jumps a:focus-visible {
  border-color: ${u.primaryBg2};
  background: ${u.primaryBg};
  color: ${u.primary};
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
  background: ${u.surface};
  border: 1px solid ${u.border};
  border-radius: 21px;
  box-shadow: ${u.shadow};
  scroll-margin-top: 100px;
}
.owj-detail-page .saved-panel--wide,
.owj-detail-page .saved-panel--map {
  grid-column: 1 / -1;
}
.owj-detail-page .saved-panel h2 {
  margin: 0 0 15px;
  color: ${u.text};
  font-size: clamp(16px, 1.7vw, 19px);
  font-weight: 850;
  line-height: 1.65;
}
.owj-detail-page .saved-panel > p,
.owj-detail-page .saved-panel__head p {
  margin: 5px 0 0;
  color: ${u.textSec};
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
  border-color: ${u.primaryBg2};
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
  border: 1px solid ${u.primaryBg2};
  background: ${u.primaryBg};
  color: ${u.primary};
  font-size: 31px;
  font-weight: 900;
  line-height: 1.4;
  text-align: center;
}
.owj-detail-page .score-final small {
  color: ${u.primary};
  font-size: 10px;
  font-weight: 750;
  line-height: 1.6;
  text-align: center;
}
.owj-detail-page .score-final--strong-value {
  color: ${u.green}; border-color: ${u.greenBg2}; background: ${u.greenBg};
}
.owj-detail-page .score-final--strong-value small { color: ${u.green}; }
.owj-detail-page .score-final--weak-value {
  color: ${u.red}; border-color: ${u.redBg2}; background: ${u.redBg};
}
.owj-detail-page .score-final--weak-value small { color: ${u.red}; }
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
  background: ${u.raised};
  border: 1px solid ${u.border};
  border-radius: 13px;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dt,
.owj-detail-page .saved-stack dt {
  margin: 0;
  color: ${u.textMuted};
  font-size: 11px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page :where(.saved-facts, .score-component-grid, .score-valuation-grid) dd,
.owj-detail-page .saved-stack dd {
  margin: 0;
  color: ${u.text};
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
  background: ${u.primaryBg};
  border: 1px dashed ${u.primaryBg2};
  color: ${u.textSec};
  overflow-x: auto;
  scrollbar-width: thin;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.owj-detail-page .score-equation span {
  color: ${u.text}; font-size: 16px; font-weight: 800; background:white;
}
.owj-detail-page .score-equation b { color: ${u.textMuted}; font-size: 17px; }
.owj-detail-page .score-equation strong {
  color: ${u.primary}; font-size: 20px; font-weight: 900;
}
.owj-detail-page .score-valuation-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.owj-detail-page .score-valuation-grid > div { background: ${u.surface}; border-color: ${u.borderMed}; }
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
  background: ${u.raised};
  color: ${u.textSec};
  font-size: 12px;
  line-height: 1.95;
  overflow-wrap: anywhere;
}
.owj-detail-page .score-explanations li::before {
  content: '•';
  position: absolute;
  top: 10px;
  right: 12px;
  color: ${u.secondaryDark};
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
  border: 1px solid ${u.borderLight};
  background: ${u.surface};
  color: ${u.text};
  border-radius: 11px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
  transition: background .18s ease;
}
.owj-detail-page .nearby-refresh:hover:not(:disabled) { background: ${u.raised}; }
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
  border: 1px solid ${u.border};
  background: ${u.raised};
  border-radius: 13px;
}
.owj-detail-page .nearby-place-list article > span {
  flex: none;
  display: grid;
  place-items: center;
  min-width: 53px;
  min-height: 38px;
  padding: 7px 10px;
  color: ${u.secondaryDark};
  background: ${u.secondaryBg};
  border-radius: 10px;
  font-size: 11px;
  font-weight: 750;
}
.owj-detail-page .nearby-place-list article > div {
  display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 4px;
}
.owj-detail-page .nearby-place-list article strong {
  color: ${u.text}; font-size: 12px; font-weight: 800; line-height: 1.7;
}
.owj-detail-page .nearby-place-list article small {
  color: ${u.textMuted}; font-size: 11px; line-height: 1.6; overflow-wrap: anywhere;
}
.owj-detail-page .nearby-place-list article b {
  display: flex; flex-direction: column; align-items: flex-end; gap: 3px;
  color: ${u.text}; flex: none; font-size: 12px; font-weight: 800;
  white-space: nowrap;
}
.owj-detail-page .nearby-place-list article b small {
  color: ${u.secondaryDark}; font-size: 10px; font-weight: 750;
}
.owj-detail-page .nearby-place-list > p {
  grid-column: 1/-1;
  margin: 0;
  color: ${u.textMuted};
  padding: 15px;
  border-radius: 13px;
  background: ${u.raised};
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
  border-bottom: 1px solid ${u.border};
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
  background: ${u.secondaryBg};
  color: ${u.secondaryDark};
  border: 1px solid ${u.secondaryBg2};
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
  border: 1px solid ${u.borderMed};
  border-radius: 11px;
  background: ${u.raised};
  color: ${u.textSec};
  font-size: 12px;
  font-weight: 650;
  line-height: 1.7;
}
.owj-detail-page .saved-amenity::before {
  content: '•'; font-size: 14px; font-weight: 900; line-height: 1;
}
.owj-detail-page .saved-amenity--yes {
  color: ${u.green}; background: ${u.greenBg}; border-color: ${u.greenBg2};
}
.owj-detail-page .saved-amenity--yes::before { content: '✓'; }
.owj-detail-page .saved-amenity--no {
  color: ${u.textMuted}; background: ${u.raised}; border-color: ${u.border};
}
.owj-detail-page .saved-amenity--no::before { content: '−'; }
.owj-detail-page .saved-amenity--unknown::before { content: none; }
.owj-detail-page .coverage-meter {
  display: block;
  height: 9px;
  width: 100%;
  margin: 8px 0 17px;
  overflow: hidden;
  background: ${u.borderLight};
  border-radius: 999px;
}
.owj-detail-page .coverage-meter > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: ${u.secondary};
  transition: width .5s ease;
}
.owj-detail-page .saved-panel > strong:not(.saved-advertiser) {
  color: ${u.text}; font-size: 26px; font-weight: 900;
}
.owj-detail-page .owj-detail-state {
  display: grid;
  place-items: center;
  min-height: min(67vh, 650px);
  margin: 20px 0;
  padding: 28px 16px;
  border: 1px solid ${u.border};
  border-radius: 22px;
  background: ${u.surface};
  box-shadow: ${u.shadow};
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
  background: ${u.primaryBg};
  color: ${u.primary};
}
.owj-detail-page .owj-detail-state--error .owj-detail-state__icon {
  background: ${u.redBg}; color: ${u.red};
}
.owj-detail-page .owj-detail-state h1 {
  font-size: 21px;
  line-height: 1.7;
  margin: 0 0 8px;
  font-weight: 900;
  color: ${u.text};
}
.owj-detail-page .owj-detail-state p {
  color: ${u.textSec};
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
  border: 1px solid ${u.primaryBg2};
  background: ${u.primaryBg};
  color: ${u.primary};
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

`;function Z({label:e,value:t}){return(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`dt`,{children:e}),(0,y.jsx)(`dd`,{children:q(t??`—`)})]})}function oe({description:e}){let t=(0,v.useRef)(null),[n,r]=(0,v.useState)(!1),[i,a]=(0,v.useState)(!1),o=q(e||`توضیح عمومی برای این آگهی ذخیره نشده است.`);return(0,v.useEffect)(()=>r(!1),[e]),(0,v.useLayoutEffect)(()=>{let e=t.current;if(!e)return;let n=!0,r=()=>{if(!n)return;let t=Number.parseFloat(window.getComputedStyle(e).lineHeight);a(Number.isFinite(t)&&e.scrollHeight>t*3+1)};r();let i=typeof ResizeObserver>`u`?null:new ResizeObserver(r);return i?.observe(e),window.addEventListener(`resize`,r),document.fonts?.ready.then(r),()=>{n=!1,i?.disconnect(),window.removeEventListener(`resize`,r)}},[o,n]),(0,y.jsxs)(`div`,{className:`saved-description`,children:[(0,y.jsx)(`p`,{id:`listing-description`,ref:t,className:`saved-description__text${n?``:` saved-description__text--collapsed`}`,children:o}),i&&(0,y.jsx)(`button`,{className:`saved-description__toggle`,type:`button`,"aria-expanded":n,"aria-controls":`listing-description`,onClick:()=>r(e=>!e),children:n?`نمایش کمتر`:`نمایش بیشتر`})]})}function Q({token:e}){let{catalogOnly:n,session:r}=t(),u=r?.scopes?.some(e=>[`analytics:operate`,`analytics:admin`].includes(e));l();let[g,b]=(0,v.useState)(null),[x,S]=(0,v.useState)(null),[C,w]=(0,v.useState)(!1),[T,E]=(0,v.useState)(``),[D,O]=(0,v.useState)(!1),[k,A]=(0,v.useState)(null),[j,M]=(0,v.useState)([]),[N,P]=(0,v.useState)(!0),F=k?.listing?.evidence?.comparables||[],I=f([e,...F.map(e=>e.token)]);(0,v.useEffect)(()=>{let t=new AbortController;return fetch(`/listings/${encodeURIComponent(e)}`,{signal:t.signal,headers:{accept:`application/json`}}).then(e=>e.ok?e.json():Promise.reject(Error(e.status===404?`آگهی ذخیره‌شده پیدا نشد.`:`HTTP ${e.status}`))).then(b).catch(e=>{e.name!==`AbortError`&&S(e.message)}),()=>t.abort()},[e]),(0,v.useEffect)(()=>{let t=new AbortController;return P(!0),Promise.all([fetch(`/score-details/${encodeURIComponent(e)}`,{signal:t.signal}).then(e=>e.ok?e.json():null),n?{scores:[]}:fetch(`/listings/${encodeURIComponent(e)}/scenario-scores`,{signal:t.signal}).then(e=>e.ok?e.json():{scores:[]})]).then(([e,t])=>{A(e),M(t?.scores||[])}).catch(e=>{e.name!==`AbortError`&&A(null)}).finally(()=>{t.signal.aborted||P(!1)}),()=>t.abort()},[e,n]);let R=async()=>{w(!0),E(``);try{let t=await fetch(`/listings/${encodeURIComponent(e)}/refetch`,{method:`POST`,headers:{accept:`application/json`}}),n=await t.json();if(!t.ok)throw Error(n.message||`HTTP ${t.status}`);b(n.listing),E(n.changed?`جزئیات تازه دریافت و ذخیره شد.`:`آگهی بررسی شد؛ تغییری وجود نداشت.`)}catch(e){E(`بازیابی ناموفق بود: ${e.message}`)}finally{w(!1)}},V=async()=>{O(!0),E(``);try{let t=await fetch(`/listings/${encodeURIComponent(e)}/nearby-places`,{method:`POST`,headers:{accept:`application/json`}}),n=await t.json();if(!t.ok)throw Error(n.message||`HTTP ${t.status}`);b(n.listing),E(`${s(n.nearbyPlaces.length)} مکان حمل‌ونقل عمومی ذخیره شد.`)}catch(e){E(`دریافت مکان‌های اطراف ناموفق بود: ${e.message}`)}finally{O(!1)}};if(!g&&!x)return(0,y.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,y.jsx)(`style`,{children:X}),(0,y.jsx)(c,{active:`listings`}),(0,y.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,y.jsx)(`section`,{className:`owj-detail-state`,role:`status`,"aria-live":`polite`,children:(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,y.jsx)(i,{name:`building`,size:29})}),(0,y.jsx)(`h1`,{children:`در حال بارگذاری جزئیات آگهی…`}),(0,y.jsx)(`p`,{children:`اطلاعات ملک، قیمت و موقعیت مکانی در حال دریافت است.`})]})})})]});if(x)return(0,y.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,y.jsx)(`style`,{children:X}),(0,y.jsx)(c,{active:`listings`}),(0,y.jsx)(`main`,{id:`main-content`,tabIndex:-1,className:`saved-detail-main`,children:(0,y.jsx)(`section`,{className:`owj-detail-state owj-detail-state--error`,role:`alert`,children:(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`span`,{className:`owj-detail-state__icon`,children:(0,y.jsx)(i,{name:`alert`,size:29})}),(0,y.jsx)(`h1`,{children:`جزئیات آگهی در دسترس نیست`}),(0,y.jsx)(`p`,{children:q(x)}),(0,y.jsx)(`a`,{href:`/catalog`,children:`بازگشت به فهرست آگهی‌ها`})]})})})]});let H=g.property||{},U=g.pricing||{},J=k?.listing?.scores,Y=J?W(g,{recommendation:J.recommendation,confidence:J.confidence,generatedAt:k.generatedAt}).score:g.listingEvidence?.score,Q=J&&[`available`,`stale`].includes(Y?.status)?k.listing:null,$=Q?.formula;return(0,y.jsxs)(`div`,{className:`owj-detail-page`,dir:`rtl`,children:[(0,y.jsx)(`style`,{children:X}),(0,y.jsx)(c,{active:`listings`}),(0,y.jsxs)(`main`,{className:`saved-detail-main`,id:`main-content`,tabIndex:-1,children:[(0,y.jsxs)(`nav`,{className:`saved-detail-breadcrumb`,"aria-label":`مسیر صفحه`,children:[(0,y.jsx)(`a`,{href:`/catalog`,children:`آگهی‌ها`}),(0,y.jsx)(`span`,{"aria-hidden":`true`,children:`‹`}),(0,y.jsx)(`span`,{children:q(g.neighborhood||g.token)})]}),(0,y.jsxs)(`header`,{className:`saved-detail-hero`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsxs)(`div`,{className:`catalog-tags`,children:[(0,y.jsx)(`span`,{className:`status-pill status-pill--active`,children:q(G[g.advertiserType]||`نامشخص`)}),(0,y.jsx)(`span`,{className:`status-pill`,children:q(g.neighborhood||`مکان نامشخص`)}),(0,y.jsx)(`span`,{className:`status-pill`,children:ie(g.publication,g.firstSeenAt)}),Q&&(0,y.jsxs)(`span`,{className:`score-tag score-tag--${Q.scores.band}`,children:[`امتیاز اصلی `,s(Q.scores.recommendation),` ·`,` `,K[Q.scores.band],Y.status===`stale`?` · تحلیل قدیمی`:``]}),Q&&j.map(e=>(0,y.jsxs)(`span`,{className:`score-tag score-tag--scenario`,children:[q(e.name),`: `,s(e.recommendation)]},e.scenarioId))]}),(0,y.jsx)(`h1`,{children:q(g.title)}),(0,y.jsx)(oe,{description:g.description},g.token),(0,y.jsxs)(`div`,{className:`saved-detail-highlights`,"aria-label":`مشخصات کلیدی ملک`,children:[(0,y.jsxs)(`span`,{children:[`متراژ `,(0,y.jsxs)(`strong`,{children:[s(H.area),` متر`]})]}),(0,y.jsxs)(`span`,{children:[`اتاق `,(0,y.jsx)(`strong`,{children:s(H.rooms)})]}),(0,y.jsxs)(`span`,{children:[`سال ساخت`,` `,(0,y.jsx)(`strong`,{children:o(H.constructionYear)})]})]})]}),(0,y.jsxs)(`aside`,{className:`saved-detail-price`,children:[(0,y.jsx)(`span`,{children:`قیمت کل`}),(0,y.jsx)(`strong`,{children:a(U.price)}),(0,y.jsxs)(`small`,{children:[`هر متر `,a(U.pricePerMeter)]}),u&&(0,y.jsxs)(`button`,{type:`button`,onClick:R,disabled:C,children:[(0,y.jsx)(i,{name:`refresh`,size:16}),C?`در حال دریافت…`:`دریافت دوباره جزئیات`]}),B(g.url)!==e&&g.url&&(0,y.jsxs)(`a`,{href:g.url,target:`_blank`,rel:`noreferrer`,children:[`مشاهده آگهی `,(0,y.jsx)(i,{name:`external`,size:16})]}),(0,y.jsx)(`p`,{className:`saved-refetch-status`,"aria-live":`polite`,children:q(T)})]})]}),B(g.url)===e&&(0,y.jsx)(L,{token:e,listingUrl:z(g.url)},`${r?.subject}:${e}`),(0,y.jsx)(p,{token:e,assignments:I,removed:g.lifecycle?.status===`removed`}),(0,y.jsx)(h,{evidence:g.listingEvidence}),!N&&!Q&&(0,y.jsx)(`p`,{role:`status`,children:Y?.status===`insufficient-data`?`داده کافی برای محاسبه امتیاز این فایل وجود ندارد.`:Y?.status===`not-scored`?`هنوز برای این فایل امتیازی تولید نشده است.`:`اطلاعات امتیاز فعلاً در دسترس نیست.`}),Q&&Y.status===`stale`&&(0,y.jsx)(`p`,{role:`status`,children:`این امتیاز مربوط به تحلیل قدیمی است یا اطلاعات فایل پس از تحلیل تغییر کرده؛ پیش از تصمیم‌گیری دوباره بررسی کنید.`}),(0,y.jsx)(ne,{listing:g,scoreDetail:Q?k:null,scoreLoading:N}),(0,y.jsx)(te,{images:g.images,title:g.title},g.token),(0,y.jsxs)(`nav`,{className:`saved-detail-jumps`,"aria-label":`دسترسی سریع به بخش‌های آگهی`,children:[(0,y.jsx)(`a`,{href:`#owj-specs`,children:`مشخصات ملک`}),(0,y.jsx)(`a`,{href:`#owj-pricing`,children:`قیمت‌گذاری`}),(0,y.jsx)(`a`,{href:`#owj-amenities`,children:`امکانات`}),(0,y.jsx)(`a`,{href:`#owj-map`,children:`موقعیت روی نقشه`}),Q&&(0,y.jsx)(`a`,{href:`#owj-score`,children:`تحلیل امتیاز`}),Q&&(0,y.jsx)(`a`,{href:`#owj-comparables`,children:`خانه‌های مشابه`})]}),(0,y.jsxs)(`div`,{className:`saved-detail-grid`,children:[Q&&(0,y.jsxs)(`section`,{id:`owj-score`,className:`saved-panel saved-panel--wide score-detail-panel`,children:[(0,y.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`h2`,{children:`امتیاز، محاسبه و نتیجه نهایی`}),(0,y.jsxs)(`p`,{children:[`نسخه `,q(k.scoringVersion),` · رتبه`,` `,s(k.population.rank),` از`,` `,s(k.population.total)]})]}),(0,y.jsxs)(`strong`,{className:`score-final score-final--${Q.scores.band}`,children:[s(Q.scores.recommendation),(0,y.jsx)(`small`,{children:K[Q.scores.band]})]})]}),(0,y.jsxs)(`div`,{className:`score-component-grid`,children:[(0,y.jsx)(Z,{label:`ارزش قیمت ترکیبی`,value:s(Q.scores.dealValue)}),(0,y.jsx)(Z,{label:`مقایسه با مدل`,value:s(Q.scores.modelValue)}),(0,y.jsx)(Z,{label:`آگهی‌های مشابه`,value:s(Q.scores.nearbyValue)}),(0,y.jsx)(Z,{label:`جایگاه محلی`,value:s(Q.scores.localPosition)}),(0,y.jsx)(Z,{label:`اعتماد داده`,value:s(Q.scores.confidence)}),(0,y.jsx)(Z,{label:`ریسک`,value:s(Q.scores.risk)}),(0,y.jsx)(Z,{label:`کیفیت ملک`,value:s(Q.scores.propertyQuality)}),(0,y.jsx)(Z,{label:`کیفیت داده`,value:s(Q.scores.dataQuality)})]}),Number.isFinite($?.appliedConfidenceGate)&&Number.isFinite($?.appliedRiskGate)&&(0,y.jsxs)(`div`,{className:`score-equation`,dir:`ltr`,children:[(0,y.jsx)(`span`,{children:s(Q.scores.dealValue)}),(0,y.jsx)(`b`,{children:`×`}),(0,y.jsx)(`span`,{children:q($.appliedConfidenceGate.toFixed(3))}),(0,y.jsx)(`b`,{children:`×`}),(0,y.jsx)(`span`,{children:q($.appliedRiskGate.toFixed(3))}),(0,y.jsx)(`b`,{children:`=`}),(0,y.jsx)(`strong`,{children:s(Q.scores.recommendation)})]}),(0,y.jsxs)(`div`,{className:`score-valuation-grid`,children:[(0,y.jsx)(Z,{label:`قیمت برآوردی`,value:a(Q.valuation?.predictedPrice)}),(0,y.jsx)(Z,{label:`بازه پایین برآورد`,value:a(Q.valuation?.predictionRangeLow)}),(0,y.jsx)(Z,{label:`بازه بالای برآورد`,value:a(Q.valuation?.predictionRangeHigh)}),(0,y.jsx)(Z,{label:`اختلاف قیمت آگهی با برآورد`,value:a(Q.valuation?.askingVsPrediction)})]}),!!Q.explanations?.length&&(0,y.jsx)(`ul`,{className:`score-explanations`,children:Q.explanations.map(e=>(0,y.jsx)(`li`,{children:q(_(e))},e))})]}),Q&&!F.length&&(0,y.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,y.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,y.jsx)(`p`,{children:`برای این آگهی مقایسه مشابه کافی در خروجی فعلی وجود ندارد.`})]}),!!F.length&&(0,y.jsxs)(`section`,{id:`owj-comparables`,className:`saved-panel saved-panel--wide`,children:[(0,y.jsx)(`div`,{className:`saved-panel__head`,children:(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`h2`,{children:`خانه‌های مشابه مورد مقایسه`}),(0,y.jsxs)(`p`,{children:[s(F.length),` آگهی نزدیک و مشابه که در برآورد این ملک استفاده شده‌اند.`]})]})}),(0,y.jsx)(`div`,{className:`comparable-list`,children:F.map(e=>(0,y.jsxs)(`article`,{children:[(0,y.jsxs)(`div`,{className:`comparable-identity`,children:[(0,y.jsx)(`span`,{children:q(e.neighborhood)}),(0,y.jsx)(`a`,{href:`/listing/${e.token}`,children:q(e.title)}),(0,y.jsxs)(`small`,{children:[s(e.area),` متر ·`,` `,s(e.rooms),` اتاق · فاصله`,` `,s(e.distanceMeters),` متر`]})]}),(0,y.jsxs)(`b`,{className:`comparable-similarity`,children:[`شباهت `,s(e.similarity),`٪`]}),(0,y.jsxs)(`div`,{className:`comparable-price`,children:[(0,y.jsx)(`strong`,{children:a(e.askingPrice)}),(0,y.jsxs)(`small`,{children:[`هر متر `,a(e.askingPricePerMeter)]})]}),(0,y.jsx)(p,{token:e.token,assignments:I})]},e.token))})]}),(0,y.jsxs)(`section`,{id:`owj-map`,className:`saved-panel saved-panel--map`,children:[(0,y.jsxs)(`div`,{className:`saved-panel__head`,children:[(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`h2`,{children:`موقعیت و حمل‌ونقل عمومی`}),(0,y.jsx)(`p`,{children:`مختصات عمومی آگهی ممکن است تقریبی باشد.`})]}),u&&(0,y.jsx)(`button`,{className:`nearby-refresh`,type:`button`,onClick:V,disabled:D,children:D?`در حال جستجو…`:`به‌روزرسانی مکان‌های اطراف`})]}),(0,y.jsx)(ee,{coordinates:g.coordinates,places:g.nearbyPlaces||[]}),(0,y.jsxs)(`div`,{className:`nearby-place-list`,children:[(g.nearbyPlaces||[]).map(e=>{let t=ae(e);return(0,y.jsxs)(`article`,{children:[(0,y.jsx)(`span`,{children:e.category===`metro-station`?`مترو`:`اتوبوس`}),(0,y.jsxs)(`div`,{children:[(0,y.jsx)(`strong`,{children:q(e.title)}),(0,y.jsx)(`small`,{children:e.routeMode===`pedestrian`?`مسیر پیاده محاسبه‌شده توسط نشان`:`فاصله برآوردی سرویس مکان‌های نزدیک نشان`})]}),(0,y.jsxs)(`b`,{children:[t.distance,t.duration&&(0,y.jsx)(`small`,{children:t.duration})]})]},e.poiHash||`${e.category}-${e.title}-${e.distanceMeters}`)}),!g.nearbyPlaces?.length&&(0,y.jsx)(`p`,{children:`هنوز مکان عمومی اطراف این ملک دریافت نشده است.`})]})]}),(0,y.jsxs)(`section`,{id:`owj-specs`,className:`saved-panel saved-panel--wide`,children:[(0,y.jsx)(`h2`,{children:`مشخصات ملک`}),(0,y.jsxs)(`dl`,{className:`saved-facts`,children:[(0,y.jsx)(Z,{label:`متراژ`,value:H.area==null?`—`:`${s(H.area)} متر`}),(0,y.jsx)(Z,{label:`اتاق`,value:s(H.rooms)}),(0,y.jsx)(Z,{label:`سال ساخت`,value:o(H.constructionYear)}),(0,y.jsx)(Z,{label:`طبقه`,value:s(H.floor)}),(0,y.jsx)(Z,{label:`تعداد طبقات`,value:s(H.totalFloors)}),(0,y.jsx)(Z,{label:`واحد در طبقه`,value:s(H.unitsPerFloor)}),Object.entries(g.propertyDetails||{}).map(([e,t])=>(0,y.jsx)(Z,{label:re[e]||e,value:t},e))]})]}),(0,y.jsxs)(`section`,{id:`owj-pricing`,className:`saved-panel saved-panel--facts`,children:[(0,y.jsx)(`h2`,{children:`قیمت‌گذاری`}),(0,y.jsxs)(`dl`,{className:`saved-stack`,children:[(0,y.jsx)(Z,{label:`قیمت کل`,value:a(U.price)}),(0,y.jsx)(Z,{label:`قیمت هر متر`,value:a(U.pricePerMeter)}),(0,y.jsx)(Z,{label:`ودیعه`,value:a(U.deposit)}),(0,y.jsx)(Z,{label:`اجاره`,value:a(U.rent)})]})]}),(0,y.jsxs)(`section`,{className:`saved-panel`,children:[(0,y.jsx)(`h2`,{children:`نوع آگهی‌دهنده`}),(0,y.jsx)(`strong`,{className:`saved-advertiser`,children:q(G[g.advertiserType]||`نامشخص`)}),(0,y.jsx)(`p`,{children:`ابتدا برچسب عمومی دیوار بررسی می‌شود و سپس زبان توضیحات آگهی، با محافظت در برابر عبارت‌هایی مانند «املاک تماس نگیرد». هیچ اطلاعات تماسی در این طبقه‌بندی ذخیره نمی‌شود.`})]}),(0,y.jsxs)(`section`,{id:`owj-amenities`,className:`saved-panel saved-panel--wide`,children:[(0,y.jsx)(`h2`,{children:`امکانات`}),(0,y.jsx)(`div`,{className:`saved-amenities`,children:Object.entries(g.amenities||{}).map(([e,t])=>(0,y.jsxs)(`span`,{className:`saved-amenity saved-amenity--${t===!0?`yes`:t===!1?`no`:`unknown`}`,children:[q(m[e]||e),`:`,` `,t===!0?`دارد`:t===!1?`ندارد`:`نامشخص`]},e))})]}),(0,y.jsxs)(`section`,{className:`saved-panel saved-panel--facts`,children:[(0,y.jsx)(`h2`,{children:`مکان و منبع`}),(0,y.jsxs)(`dl`,{className:`saved-stack`,children:[(0,y.jsx)(Z,{label:`شهر`,value:g.city}),(0,y.jsx)(Z,{label:`محله`,value:g.neighborhood}),(0,y.jsx)(Z,{label:`دقت مختصات`,value:g.coordinates?.accuracy}),(0,y.jsx)(Z,{label:`منبع استخراج`,value:g.extraction?.source})]})]}),(0,y.jsxs)(`section`,{className:`saved-panel`,children:[(0,y.jsx)(`h2`,{children:`پوشش استخراج`}),(0,y.jsx)(`div`,{className:`coverage-meter`,children:(0,y.jsx)(`span`,{style:{width:`${g.extraction?.coveragePercent||0}%`}})}),(0,y.jsxs)(`strong`,{children:[s(g.extraction?.coveragePercent||0),`٪`]}),(0,y.jsxs)(`p`,{children:[s(g.extraction?.presentFields?.length||0),` `,`فیلد کلیدی موجود است.`]})]}),!!g.attributes?.length&&(0,y.jsxs)(`section`,{className:`saved-panel saved-panel--wide`,children:[(0,y.jsx)(`h2`,{children:`ویژگی‌های ساختاریافته`}),(0,y.jsx)(`dl`,{className:`saved-facts`,children:g.attributes.map(e=>(0,y.jsx)(Z,{label:e.label,value:e.value},`${e.key}-${e.label}`))})]})]})]}),(0,y.jsx)(d,{})]})}export{Q as default};