import { useAnalyticsSession } from "./AuthGate.jsx";
import { MarketPushControl } from "./MarketPush.jsx";
import { useListingAssignments } from "./ListingAssignment.jsx";
import ListingCard from "./CatalogListingCard.jsx";
import CatalogDistrictMap from "./CatalogDistrictMap.jsx";
import DynamicSelect from "./DynamicSelect.jsx";
import { categoryLabel, lifecycleLabels } from "./listingLabels.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppFooter,
  AppHeader,
  Icon,
  T,
  formatNumber,
  injectGlobalCSS,
} from "./shared.jsx";
const LISTINGS_PAGE_SIZE = 40;

function refreshWhileVisible(refresh, intervalMs, initialDelay = 0) {
  const controller = new AbortController();
  let timer;
  let busy = false;
  let nextRefresh = Date.now() + initialDelay;
  function schedule() {
    clearTimeout(timer);
    if (document.hidden || busy || controller.signal.aborted) return;
    timer = setTimeout(async () => {
      busy = true;
      try {
        await refresh(controller.signal);
      } finally {
        busy = false;
        nextRefresh = Date.now() + intervalMs;
        schedule();
      }
    }, Math.max(0, nextRefresh - Date.now()));
  }
  document.addEventListener("visibilitychange", schedule);
  schedule();
  return () => {
    document.removeEventListener("visibilitychange", schedule);
    clearTimeout(timer);
    controller.abort();
  };
}
const lifecycleOptions = [
  { value: "all", label: "همه" },
  ...Object.entries(lifecycleLabels).map(([value, label]) => ({ value, label })),
];
const readinessOptions = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "scoring-ready", label: "آماده امتیازدهی" },
  { value: "history-only", label: "فقط سابقه" },
];
const advertiserOptions = [
  { value: "all", label: "همه آگهی‌دهندگان" },
  { value: "personal", label: "فایل شخصی" },
  { value: "real-estate-business", label: "مشاور املاک" },
  { value: "unknown", label: "نامشخص" },
];
const scoreBandOptions = [
  { value: "all", label: "همه رده‌ها" },
  { value: "strong-value", label: "ارزش قوی" },
  { value: "promising", label: "امیدبخش" },
  { value: "fair", label: "منصفانه" },
  { value: "weak-value", label: "ضعیف" },
];

/*
 * OWJ catalog presentation. Styles live in this JSX file and are scoped to
 * .listings-page, so no external stylesheet or global catalog selectors.
 */
const CATALOG_CSS = `
  .listings-page {
    --catalog-bg: ${T.bg};
    --catalog-surface: ${T.surface};
    --catalog-ink: ${T.text};
    --catalog-muted: ${T.textMuted};
    --catalog-border: ${T.borderMed};
    --catalog-primary: ${T.primary};
    --catalog-accent: ${T.secondary};
    min-width: 0;
    min-height: 100svh;
    background: ${T.bg};
    color: ${T.text};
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
    background: ${T.surface};
    border: 1px solid ${T.border};
    border-radius: 23px;
    box-shadow: ${T.shadow};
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
    background: ${T.primary};
  }
  .listings-page .listings-hero > div { min-width: 0; }
  .listings-page .location-kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 12px;
    border-radius: 999px;
    background: ${T.primaryBg};
    color: ${T.primary};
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
    color: ${T.text};
  }
  .listings-page .listings-hero p {
    max-width: 650px;
    margin: 0;
    color: ${T.textSec};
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
    background: ${T.raised};
    border: 1px solid ${T.border};
    border-radius: 18px;
    text-align: center;
  }
  .listings-page .listing-total strong {
    color: ${T.primary};
    font-size: clamp(29px, 3vw, 38px);
    line-height: 1.3;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-total span {
    color: ${T.textSec};
    font-size: 12px;
    font-weight: 650;
  }
  .listings-page .listing-filters {
    display: grid;
    grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(0, 1fr));
    gap: 14px;
    padding: clamp(17px, 2.6vw, 28px);
    margin-bottom: 23px;
    border: 1px solid ${T.border};
    border-radius: 22px;
    background: ${T.surface};
    box-shadow: ${T.shadow};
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
    color: ${T.text};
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
    background: ${T.surface};
    border: 1px solid ${T.borderLight};
    border-radius: 11px;
    color: ${T.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: background .18s ease, border-color .18s ease, color .18s ease;
  }
  .listings-page .listing-filters__toolbar .listing-reset:hover {
    background: ${T.primaryBg};
    border-color: ${T.primaryBg2};
    color: ${T.primary};
  }
  .listings-page :is(.listing-filter, .listing-choice) {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    color: ${T.textSec};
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
    color: ${T.text};
    background: ${T.surface};
    border: 1px solid ${T.borderLight};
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
    border-color: ${T.primary};
    box-shadow: 0 0 0 3px rgba(102,48,141,.095);
  }
  .listings-page .listing-filter--search { position: relative; }
  .listings-page .listing-filter--search input { padding-inline-start: 42px; }
  .listings-page .listing-search__icon {
    position: absolute;
    inset-inline-start: 14px;
    bottom: 15px;
    display: inline-flex;
    color: ${T.textMuted};
    pointer-events: none;
  }
  .listings-page .listing-filter-chips { grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7px; }
  .listings-page .listing-filter-chips button { display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:5px 10px;border:1px solid ${T.primaryBg2};border-radius:999px;background:${T.primaryBg};color:${T.primary};cursor:pointer;font:inherit;font-size:11px;font-weight:750; }
  .listings-page .scenario-filter-note { grid-column:1/-1;margin:-4px 0 0;color:${T.textMuted};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice { grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px;border:1px solid ${T.primaryBg2};border-radius:14px;background:${T.primaryBg}; }
  .listings-page .catalog-voice__copy { min-width:0; }
  .listings-page .catalog-voice__copy strong { display:block;color:${T.text};font-size:13px; }
  .listings-page .catalog-voice__copy p { margin:4px 0 0;color:${T.textSec};font-size:11px;line-height:1.8;overflow-wrap:anywhere; }
  .listings-page .catalog-voice__actions { display:flex;align-items:center;gap:8px; }
  .listings-page .catalog-voice__button { display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:9px 13px;border:1px solid ${T.primaryBg2};border-radius:11px;background:${T.surface};color:${T.primary};cursor:pointer;font:inherit;font-size:12px;font-weight:800; }
  .listings-page .catalog-voice__button:disabled { cursor:not-allowed;opacity:.5; }
  .listings-page .catalog-voice__button.is-recording { border-color:${T.redBg2};background:${T.redBg};color:${T.red}; }
  .listings-page .catalog-voice__button svg { flex:none; }
  .listings-page .catalog-voice__status { grid-column:1/-1;margin:0;color:${T.textSec};font-size:11px;line-height:1.8; }
  .listings-page .catalog-voice__status[data-error="true"] { color:${T.red}; }
  .listings-page .listing-filters__advanced {
    grid-column: 1 / -1;
    min-width: 0;
    margin-top: 2px;
    border: 1px solid ${T.borderMed};
    background: ${T.surfaceLight};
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
    color: ${T.text};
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
    background: ${T.primaryBg};
    color: ${T.primary};
  }
  .listings-page .listing-filters__chevron {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    transition: transform .18s ease;
    color: ${T.textMuted};
  }
  .listings-page .listing-filters__advanced[open] .listing-filters__chevron {
    transform: rotate(180deg);
  }
  .listings-page .listing-filters__advanced-body {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 17px;
    padding: 21px;
    border-top: 1px solid ${T.border};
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
    background: ${T.surface};
    border: 1px solid ${T.border};
    border-radius: 14px;
  }
  .listings-page .listing-range-card > strong {
    grid-column: 1/-1;
    color: ${T.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .listing-range-card > label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 7px;
    color: ${T.textMuted};
    font-size: 11px;
    font-weight: 700;
  }
  .listings-page .listing-range-card input {
    display: block;
    width: 100%;
    min-width: 0;
    height: 45px;
    padding: 9px 10px;
    background: ${T.surface};
    border: 1px solid ${T.borderLight};
    border-radius: 10px;
    color: ${T.text};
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
    border-top: 1px solid ${T.border};
    min-width: 0;
  }
  .listings-page .amenity-filter legend {
    padding: 0 0 11px;
    color: ${T.text};
    font-size: 13px;
    font-weight: 800;
  }
  .listings-page .amenity-filter button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 43px;
    padding: 9px 16px;
    background: ${T.surface};
    border: 1px solid ${T.borderLight};
    border-radius: 11px;
    color: ${T.textSec};
    cursor: pointer;
    font-size: 12px;
    font-weight: 750;
    transition: border-color .18s ease, background .18s ease, color .18s ease;
  }
  .listings-page .amenity-filter button:hover { border-color: ${T.primary}; color: ${T.primary}; }
  .listings-page .amenity-filter button.is-active {
    background: ${T.primaryBg};
    border-color: ${T.primaryBg2};
    color: ${T.primary};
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
    color: ${T.textSec};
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
    border: 1px solid ${T.borderMed};
    border-radius: 8px;
    background: ${T.surface};
    color: ${T.text};
    cursor: pointer;
  }
  .listings-page .catalog-pagination button:disabled {
    opacity: .45;
    cursor: not-allowed;
  }
  .listings-page .catalog-pagination span {
    color: ${T.textMuted};
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .listings-page .listing-results::before {
    content: '';
    display: inline-block;
    height: 8px;
    width: 8px;
    border-radius: 50%;
    background: ${T.secondary};
    flex: none;
  }
  .listings-page .catalog-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 350px), 1fr));
    grid-auto-rows: 1fr;
    align-items: stretch;
    gap: 14px;
  }
  .listings-page .catalog-grid:has(.file-more[open]) {
    grid-auto-rows: auto;
    align-items: start;
  }
  .listings-page .location-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
    min-height: 135px;
    padding: 28px 18px;
    border: 1px solid ${T.border};
    border-radius: 19px;
    background: ${T.surface};
    color: ${T.textSec};
    text-align: center;
    font-size: 14px;
    font-weight: 650;
  }
  .listings-page .location-state:not(.location-state--error)::before {
    content: '';
    width: 20px;
    height: 20px;
    border: 2px solid ${T.primaryBg2};
    border-top-color: ${T.primary};
    border-radius: 50%;
    animation: owjCatalogSpin 750ms linear infinite;
    flex: none;
  }
  .listings-page .location-state--error {
    min-height: 120px;
    border-color: ${T.redBg2};
    background: ${T.redBg};
    color: ${T.red};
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
    background: ${T.surface};
    border: 1px solid ${T.border};
    border-radius: 20px;
    color: ${T.textSec};
    text-align: center;
  }
  .listings-page .catalog-empty svg { color: ${T.textMuted}; }
  .listings-page .catalog-empty h2 {
    margin: 0;
    color: ${T.text};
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
    background: ${T.primary};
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
      border: 1px solid ${T.primaryBg2};
      border-radius: 10px;
      font: inherit;
      font-size: .875rem;
      font-weight: 700;
      color: ${T.primary};
      background: ${T.primaryBg};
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
`;

function SelectFilter({ id, label, className = "", ...props }) {
  return (
    <div className={`listing-choice ${className}`}>
      <label htmlFor={id}>{label}</label>
      <DynamicSelect id={id} label={label} {...props} />
    </div>
  );
}
function VoiceFilterPanel({ onApply, resultCount }) {
  const [enabled, setEnabled] = useState(null);
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const stopTimerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/ai/voice/status", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : { enabled: false })
      .then((payload) => setEnabled(Boolean(payload.enabled)))
      .catch(() => setEnabled(false));
    return () => controller.abort();
  }, []);

  const releaseRecorder = () => {
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
    stopTimerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  useEffect(() => () => releaseRecorder(), []);

  const submitRecording = async (blob) => {
    setState("processing");
    setHasError(false);
    setMessage("در حال تبدیل صدا و ساخت فیلترها…");
    try {
      const response = await fetch("/ai/voice/catalog-filters", {
        method: "POST",
        headers: { "Content-Type": blob.type.split(";")[0] || "audio/webm" },
        body: blob,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || `HTTP ${response.status}`);
      onApply(payload.filters || {});
      setMessage(`درخواست «${payload.transcript}» به فیلترهای کاتالوگ تبدیل شد.`);
    } catch (error) {
      setHasError(true);
      setMessage(error.message || "پردازش درخواست صوتی ناموفق بود.");
    } finally {
      setState("idle");
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setHasError(true);
      setMessage("مرورگر شما ضبط صدا را پشتیبانی نمی‌کند.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferred = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        releaseRecorder();
        if (blob.size) void submitRecording(blob);
      };
      recorder.start();
      setState("recording");
      setHasError(false);
      setMessage("در حال ضبط؛ درخواست ملک را بگویید. ضبط حداکثر ۲۰ ثانیه است.");
      stopTimerRef.current = window.setTimeout(() => recorder.stop(), 20_000);
    } catch (error) {
      releaseRecorder();
      setHasError(true);
      setMessage(error.name === "NotAllowedError"
        ? "برای استفاده از جستجوی صوتی، دسترسی میکروفن را فعال کنید."
        : "شروع ضبط صدا ناموفق بود.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const speakResults = async () => {
    setState("speaking");
    setHasError(false);
    setMessage("در حال ساخت صدای نتیجه با OpenAI…");
    try {
      const response = await fetch("/ai/voice/speech", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `طبق فیلترهای فعلی، ${resultCount} آگهی منطبق پیدا شده است.` }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message || `HTTP ${response.status}`);
      }
      const url = URL.createObjectURL(await response.blob());
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.onerror = () => URL.revokeObjectURL(url);
      await audio.play();
      setMessage("صدای پخش‌شده با هوش مصنوعی OpenAI تولید شده است.");
    } catch (error) {
      setHasError(true);
      setMessage(error.message || "ساخت یا پخش صدا ناموفق بود.");
    } finally {
      setState("idle");
    }
  };

  if (enabled === false) return <div className="catalog-voice">
    <div className="catalog-voice__copy">
      <strong>جستجوی صوتی</strong>
      <p>برای فعال‌شدن ورودی و خروجی صوتی، کلید سرور OpenAI را تنظیم کنید.</p>
    </div>
  </div>;

  return <div className="catalog-voice">
    <div className="catalog-voice__copy">
      <strong>فیلتر با صدای شما</strong>
      <p>مثلاً بگویید: «آپارتمان‌های ونک و میرداماد، بالای ۷۰ امتیاز، شخصی و دارای پارکینگ».</p>
    </div>
    <div className="catalog-voice__actions">
      <button
        className={`catalog-voice__button${state === "recording" ? " is-recording" : ""}`}
        type="button"
        disabled={enabled !== true || !["idle", "recording"].includes(state)}
        aria-pressed={state === "recording"}
        onClick={state === "recording" ? stopRecording : startRecording}
      >
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/></svg>
        {state === "recording" ? "پایان ضبط" : state === "processing" ? "در حال پردازش" : "گفتن فیلترها"}
      </button>
      <button className="catalog-voice__button" type="button" disabled={enabled !== true || state !== "idle"} onClick={speakResults}>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/></svg>
        شنیدن نتیجه
      </button>
    </div>
    {message && <p className="catalog-voice__status" role={hasError ? "alert" : "status"} data-error={hasError}>{message}</p>}
  </div>;
}
export default function ListingsPage() {
  const { catalogOnly, push } = useAnalyticsSession();
  injectGlobalCSS();
  const initial = new URLSearchParams(window.location.search);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState(initial.get("q") || "");
  const [mapOpen, setMapOpen] = useState(initial.get("map") === "1");
  const [region, setRegion] = useState(() => {
    const number = Number(initial.get("region"));
    return Number.isInteger(number) && number >= 1 && number <= 22 ? number : null;
  });
  const [distribution, setDistribution] = useState(null);
  const [mapRetry, setMapRetry] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const filterToggleRef = useRef(null);
  const [districts, setDistricts] = useState([...new Set(initial.getAll("district").filter((value) => value && value !== "all"))]);
  const [category, setCategory] = useState(initial.get("category") || "all");
  const [readiness, setReadiness] = useState(initial.get("readiness") || "all");
  const [lifecycle, setLifecycle] = useState(initial.get("status") || "active");
  const [advertiserType, setAdvertiserType] = useState(
    initial.get("advertiserType") || "all",
  );
  const [scenario, setScenario] = useState(catalogOnly ? "all" : initial.get("scenario") || "all");
  const [scenarios, setScenarios] = useState([]);
  const [scenarioListFailed, setScenarioListFailed] = useState(false);
  const [scenarioListAttempt, setScenarioListAttempt] = useState(0);
  const [facets, setFacets] = useState({
    districts: [],
    categories: [],
    bounds: {},
  });
  const districtOptions = useMemo(() =>
    [...new Set([...facets.districts, ...districts])].map((value) => ({ value, label: value })),
  [facets.districts, districts]);
  const categoryOptions = useMemo(() => {
    const values = new Set(facets.categories);
    if (category !== "all") values.add(category);
    return [
      { value: "all", label: "همه دسته‌ها" },
      ...Array.from(values, (value) => ({ value, label: categoryLabel(value) })),
    ];
  }, [facets.categories, category]);
  const scenarioOptions = useMemo(() => {
    const options = scenarios.map((item) => ({ value: item.scenarioId, label: item.name }));
    if (scenario !== "all" && !options.some((item) => item.value === scenario)) {
      options.push({ value: scenario, label: "سناریوی انتخاب‌شده" });
    }
    return [{ value: "all", label: "امتیاز اصلی بازار" }, ...options];
  }, [scenarios, scenario]);
  const [total, setTotal] = useState(0);
  const [minPrice, setMinPrice] = useState(initial.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(initial.get("maxPrice") || "");
  const [minPricePerMeter, setMinPricePerMeter] = useState(
    initial.get("minPricePerMeter") || "",
  );
  const [maxPricePerMeter, setMaxPricePerMeter] = useState(
    initial.get("maxPricePerMeter") || "",
  );
  const [minArea, setMinArea] = useState(initial.get("minArea") || "");
  const [maxArea, setMaxArea] = useState(initial.get("maxArea") || "");
  const [minRooms, setMinRooms] = useState(initial.get("minRooms") || "");
  const [minYear, setMinYear] = useState(initial.get("minYear") || "");
  const [minScore, setMinScore] = useState(initial.get("minScore") || "");
  const [maxScore, setMaxScore] = useState(initial.get("maxScore") || "");
  const [minConfidence, setMinConfidence] = useState(initial.get("minConfidence") || "");
  const [maxRisk, setMaxRisk] = useState(initial.get("maxRisk") || "");
  const [scoreBand, setScoreBand] = useState(initial.get("scoreBand") || "all");
  const [amenities, setAmenities] = useState(initial.getAll("amenity"));
  // The regional distribution uses every catalog filter except pagination
  // and the selected municipal region. A district is a neighborhood name.
  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries({
    q: query.trim(), category, readiness, status: lifecycle, advertiserType,
    scenario, minPrice, maxPrice, minPricePerMeter, maxPricePerMeter,
    minArea, maxArea, minRooms, minYear, minScore, maxScore, minConfidence, maxRisk, scoreBand,
  })) {
    if (value && value !== "all") filters.set(key, value);
  }
  districts.forEach((value) => filters.append("district", value));
  amenities.forEach((value) => filters.append("amenity", value));
  const mapFilters = filters.toString();
  if (region) filters.set("region", String(region));
  const filterKey = filters.toString();
  const [pagination, setPagination] = useState({ page: 0, filterKey });
  const page = pagination.filterKey === filterKey ? pagination.page : 0;
  useEffect(() => {
    setLoading(true);
    setError(null);
    let hasCurrentResults = false;
    return refreshWhileVisible(async (signal) => {
      const params = new URLSearchParams(filterKey);
      params.set("limit", String(LISTINGS_PAGE_SIZE));
      params.set("offset", String(page * LISTINGS_PAGE_SIZE));
      const endpoint = `/api/catalog?${params}`;
      await fetch(endpoint, {
        signal,
        cache: "no-store",
        headers: { accept: "application/json" },
      })
        .then(async (response) => {
          if (response.ok) return response.json();
          if (scenario !== "all" && response.status < 500) {
            const failure = await response.json().catch(() => ({}));
            const message = {
              "scenario-not-found": "این سناریو در دسترس نیست. سناریوی دیگری انتخاب کنید.",
              "scores-not-generated": "هنوز امتیاز پایه‌ای برای رتبه‌بندی فایل‌ها ثبت نشده است.",
            }[failure.error];
            if (message) throw Object.assign(new Error(message), { status: response.status });
          }
          throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
        })
        .then((payload) => {
          if (signal.aborted) return;
          setError(null);
          const lastPage = Math.max(0, Math.ceil((payload.total || 0) / LISTINGS_PAGE_SIZE) - 1);
          if (page > lastPage) {
            setPagination({ page: lastPage, filterKey });
            return;
          }
          setListings(payload.listings || []);
          setTotal(payload.total || 0);
          hasCurrentResults = true;
        })
        .catch((caught) => {
          if (signal.aborted) return;
          if (caught.status >= 400 && caught.status < 500 && ![408, 429].includes(caught.status)) {
            hasCurrentResults = false;
          }
          setError({ message: caught.message, showPrevious: hasCurrentResults });
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    }, 60_000, 250);
  }, [page, filterKey, scenario]);
  useEffect(() => {
    if (!mapOpen) return;
    setDistribution(null);
    return refreshWhileVisible(async (signal) => {
      try {
        const response = await fetch(`/api/catalog/districts?${mapFilters}`, {
          signal, cache: "no-store", headers: { accept: "application/json" },
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.regions)) throw new Error();
        if (!signal.aborted) setDistribution({ key: mapFilters, ...data });
      } catch {
        if (!signal.aborted) setDistribution({ key: mapFilters, failed: true });
      }
    }, 60_000, 250);
  }, [mapOpen, mapFilters, mapRetry]);
  useEffect(() => {
    return refreshWhileVisible(async (signal) => {
      try {
        const response = await fetch("/api/catalog/facets", { signal, cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (!signal.aborted) setFacets(data);
        }
      } catch {
        // Keep available neighborhood and category options until the next refresh.
      }
    }, 300_000);
  }, []);
  useEffect(() => {
    if (catalogOnly) return;
    const controller = new AbortController();
    fetch("/scoring-scenarios", { signal: controller.signal, headers: { accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const { scenarios } = await response.json();
        if (!Array.isArray(scenarios)) throw new Error();
        setScenarios(scenarios);
      })
      .catch(() => {
        if (!controller.signal.aborted) setScenarioListFailed(true);
      });
    return () => controller.abort();
  }, [catalogOnly, scenarioListAttempt]);
  const filtered = listings;
  const assignments = useListingAssignments(filtered.map(item => item.token));
  const pageCount = Math.ceil(total / LISTINGS_PAGE_SIZE);
  const goToPage = (nextPage) => {
    setPagination({ page: nextPage, filterKey });
    document.getElementById("catalog-results")?.scrollIntoView({ block: "start" });
  };
  useEffect(() => {
    const params = new URLSearchParams(filterKey);
    if (lifecycle === "active") params.delete("status");
    else if (lifecycle === "all") params.set("status", "all");
    if (mapOpen) params.set("map", "1");
    window.history.replaceState(null, "", `/catalog${params.size ? `?${params}` : ""}`);
  }, [filterKey, lifecycle, mapOpen]);
  const reset = () => {
    setQuery("");
    setRegion(null);
    setDistricts([]);
    setCategory("all");
    setReadiness("all");
    setLifecycle("active");
    setAdvertiserType("all");
    setScenario("all");
    setMinPrice("");
    setMaxPrice("");
    setMinPricePerMeter("");
    setMaxPricePerMeter("");
    setMinArea("");
    setMaxArea("");
    setMinRooms("");
    setMinYear("");
    setMinScore("");
    setMaxScore("");
    setMinConfidence("");
    setMaxRisk("");
    setScoreBand("all");
    setAmenities([]);
  };
  const toggleAmenity = (name) =>
    setAmenities((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    );
  const applyVoiceFilters = (filters) => {
    const text = (value) => Number.isFinite(value) ? String(value) : "";
    setQuery(filters.query || "");
    setRegion(null);
    setDistricts(Array.isArray(filters.districts) ? filters.districts : []);
    setCategory(filters.category || "all");
    setReadiness(filters.readiness || "all");
    setLifecycle(filters.status || "active");
    setAdvertiserType(filters.advertiserType || "all");
    setScenario(filters.scenarioId || "all");
    setMinPrice(text(filters.minPrice));
    setMaxPrice(text(filters.maxPrice));
    setMinPricePerMeter(text(filters.minPricePerMeter));
    setMaxPricePerMeter(text(filters.maxPricePerMeter));
    setMinArea(text(filters.minArea));
    setMaxArea(text(filters.maxArea));
    setMinRooms(text(filters.minRooms));
    setMinYear(text(filters.minYear));
    setMinScore(text(filters.minScore));
    setMaxScore(text(filters.maxScore));
    setMinConfidence(text(filters.minConfidence));
    setMaxRisk(text(filters.maxRisk));
    setScoreBand(filters.scoreBand || "all");
    setAmenities(Array.isArray(filters.amenities) ? filters.amenities : []);
  };
  // Presentation-only count for the collapsed advanced-filters label.
  const advancedFilterCount =
    [
      readiness !== "all",
      advertiserType !== "all",
      !!minPrice,
      !!maxPrice,
      !!minPricePerMeter,
      !!maxPricePerMeter,
      !!minArea,
      !!maxArea,
      !!minRooms,
      !!minYear,
      !!minScore,
      !!maxScore,
      !!minConfidence,
      !!maxRisk,
      scoreBand !== "all",
    ].filter(Boolean).length + amenities.length;
  const optionCount = advancedFilterCount + districts.length + Number(!!region)
    + Number(category !== "all") + Number(lifecycle !== "active") + Number(scenario !== "all");
  return (
    <div className="listings-page" dir="rtl">
      <style>{CATALOG_CSS}</style>
      <AppHeader active="listings" />
      <main className="listings-main" id="main-content" tabIndex={-1}>
        <header className="listings-hero">
          <div>
            <span className="location-kicker"><Icon name="database" size={17} /> فهرست املاک</span>
            <h1>آگهی‌های تهران</h1>
          </div>
          <div className="listing-total">
            <strong>{loading || (error && !error.showPrevious) ? "—" : formatNumber(total)}</strong>
            <span>آگهی منطبق</span>
          </div>
          <div className="catalog-map-controls">
            <button type="button" className="catalog-map-toggle" aria-expanded={mapOpen}
              aria-controls="catalog-district-map" onClick={() => setMapOpen((open) => !open)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                <path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21zM9 3v15.5M15 5.5V21" />
              </svg>
              {mapOpen ? "بستن نقشه" : "نمایش روی نقشه"}
            </button>
            {region && <button className="catalog-region-chip" type="button"
              aria-label={`حذف فیلتر منطقه ${formatNumber(region)}`} onClick={() => setRegion(null)}>
              منطقه {formatNumber(region)} <Icon name="close" size={16} />
            </button>}
          </div>
        </header>
        <div id="catalog-district-map" hidden={!mapOpen}>
          {mapOpen && <CatalogDistrictMap
            distribution={distribution?.key === mapFilters ? distribution : null}
            region={region} onChange={setRegion}
            onRetry={() => setMapRetry((attempt) => attempt + 1)}
          />}
        </div>
        <MarketPushControl push={push} />
        <section className="listing-filters" aria-label="فیلتر آگهی‌ها">
          <div className="listing-filters__toolbar">
            <h2>فیلتر آگهی‌ها</h2>
            <button type="button" className="listing-filters__toggle" ref={filterToggleRef}
              aria-expanded={mobileFiltersOpen} aria-controls="catalog-filter-options"
              onClick={() => setMobileFiltersOpen((open) => !open)}>
              <Icon name="sliders" size={17} />
              {mobileFiltersOpen ? "بستن فیلترها" : "فیلترها"}
              {optionCount > 0 && <span className="listing-filters__toggle-count">({formatNumber(optionCount)} فعال)</span>}
            </button>
            <button className="listing-reset" type="button" data-idle={!optionCount && !query} onClick={reset}>
              پاک‌کردن فیلترها
            </button>
          </div>
          <label
            className="listing-filter listing-filter--search"
            htmlFor="listing-search"
          >
            <span>جستجو</span>
            <span className="listing-search__icon" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="10.8" cy="10.8" r="6.7" />
                <path d="m16 16 4.2 4.2" />
              </svg>
            </span>
            <input
              id="listing-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="عنوان، محله یا شناسه آگهی"
            />
          </label>
          <div id="catalog-filter-options" className="listing-filters__options" data-expanded={mobileFiltersOpen}>
          {!catalogOnly && <VoiceFilterPanel onApply={applyVoiceFilters} resultCount={total} />}
          <SelectFilter
            id="district-filter"
            label="محله‌ها"
            className="listing-filter--district"
            options={districtOptions}
            value={districts}
            onChange={setDistricts}
            multiple
            searchable
            placeholder="همه محله‌ها"
            searchPlaceholder="جستجوی محله"
          />
          <SelectFilter
            id="category-filter"
            label="دسته"
            value={category}
            onChange={setCategory}
            options={categoryOptions}
          />
          <SelectFilter
            id="lifecycle-filter"
            label="وضعیت انتشار"
            value={lifecycle}
            onChange={setLifecycle}
            options={lifecycleOptions}
          />
          {!catalogOnly && <>
          <SelectFilter
            id="scenario-filter"
            label="سناریوی مرتب‌سازی"
            value={scenario}
            onChange={setScenario}
            options={scenarioOptions}
            searchable
          />
          <p className="scenario-filter-note">
            {scenario === "all"
              ? "فیلتر امتیاز بر اساس آخرین مدل فعال بازار اعمال می‌شود."
              : "نتایج با امتیاز سناریوی انتخاب‌شده دوباره محاسبه و از بیشترین امتیاز مرتب می‌شوند."}
          </p>
          {scenarioListFailed && (
            <div className="scenario-filter-note" role="alert">
              دریافت فهرست سناریوها ناموفق بود.{" "}
              <button type="button" onClick={() => {
                setScenarioListFailed(false);
                setScenarioListAttempt((attempt) => attempt + 1);
              }}>تلاش دوباره</button>
            </div>
          )}
          </>}
          {districts.length > 0 && <div className="listing-filter-chips" aria-label="محله‌های انتخاب‌شده">
            {districts.map((value) => <button type="button" key={value} onClick={() => setDistricts((current) => current.filter((item) => item !== value))}>{value}<span aria-hidden="true">×</span></button>)}
          </div>}
          <details
            className="listing-filters__advanced"
            defaultOpen={advancedFilterCount > 0}
          >
            <summary>
              <span>
                {
                  "\u0641\u06cc\u0644\u062a\u0631\u0647\u0627\u06cc \u0628\u06cc\u0634\u062a\u0631"
                }
              </span>
              {advancedFilterCount > 0 && (
                <span className="listing-filters__count">
                  {formatNumber(advancedFilterCount)}
                </span>
              )}
              <span className="listing-filters__chevron" aria-hidden="true">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </summary>
            <div className="listing-filters__advanced-body">
              <SelectFilter
                id="readiness-filter"
                label="پوشش داده"
                value={readiness}
                onChange={setReadiness}
                options={readinessOptions}
              />
              <SelectFilter
                id="advertiser-filter"
                label="نوع آگهی‌دهنده"
                value={advertiserType}
                onChange={setAdvertiserType}
                options={advertiserOptions}
              />
              <div className="listing-range-card">
                <strong>{scenario === "all" ? "امتیاز اصلی بازار" : "امتیاز سناریوی انتخاب‌شده"}</strong>
                <label>از<input inputMode="numeric" min="0" max="100" value={minScore} onChange={(event) => setMinScore(event.target.value)} placeholder="۰" /></label>
                <label>تا<input inputMode="numeric" min="0" max="100" value={maxScore} onChange={(event) => setMaxScore(event.target.value)} placeholder="۱۰۰" /></label>
              </div>
              <SelectFilter id="score-band-filter" label="رده امتیاز" value={scoreBand} onChange={setScoreBand} options={scoreBandOptions} />
              <label className="listing-filter"><span>حداقل اطمینان</span><input inputMode="numeric" min="0" max="100" value={minConfidence} onChange={(event) => setMinConfidence(event.target.value)} placeholder="مثلاً ۶۰" /></label>
              <label className="listing-filter"><span>حداکثر ریسک</span><input inputMode="numeric" min="0" max="100" value={maxRisk} onChange={(event) => setMaxRisk(event.target.value)} placeholder="مثلاً ۳۰" /></label>
              <div className="listing-range-card">
                <strong>قیمت کل</strong>
                <label>
                  از
                  <input
                    inputMode="numeric"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="حداقل تومان"
                  />
                </label>
                <label>
                  تا
                  <input
                    inputMode="numeric"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="حداکثر تومان"
                  />
                </label>
              </div>
              <div className="listing-range-card">
                <strong>قیمت هر متر</strong>
                <label>
                  از
                  <input
                    inputMode="numeric"
                    value={minPricePerMeter}
                    onChange={(e) => setMinPricePerMeter(e.target.value)}
                    placeholder="حداقل"
                  />
                </label>
                <label>
                  تا
                  <input
                    inputMode="numeric"
                    value={maxPricePerMeter}
                    onChange={(e) => setMaxPricePerMeter(e.target.value)}
                    placeholder="حداکثر"
                  />
                </label>
              </div>
              <div className="listing-range-card">
                <strong>متراژ</strong>
                <label>
                  از
                  <input
                    inputMode="numeric"
                    value={minArea}
                    onChange={(e) => setMinArea(e.target.value)}
                    placeholder="حداقل متر"
                  />
                </label>
                <label>
                  تا
                  <input
                    inputMode="numeric"
                    value={maxArea}
                    onChange={(e) => setMaxArea(e.target.value)}
                    placeholder="حداکثر متر"
                  />
                </label>
              </div>
              <label className="listing-filter">
                <span>حداقل اتاق</span>
                <input
                  inputMode="numeric"
                  value={minRooms}
                  onChange={(e) => setMinRooms(e.target.value)}
                  placeholder="مثلاً ۲"
                />
              </label>
              <label className="listing-filter">
                <span>حداقل سال ساخت</span>
                <input
                  inputMode="numeric"
                  value={minYear}
                  onChange={(e) => setMinYear(e.target.value)}
                  placeholder="مثلاً ۱۳۹۵"
                />
              </label>
              <fieldset className="amenity-filter">
                <legend>امکانات الزامی</legend>
                {[
                  ["elevator", "آسانسور"],
                  ["parking", "پارکینگ"],
                  ["storage", "انباری"],
                  ["balcony", "بالکن"],
                ].map(([key, label]) => (
                  <button
                    type="button"
                    aria-pressed={amenities.includes(key)}
                    className={amenities.includes(key) ? "is-active" : ""}
                    onClick={() => toggleAmenity(key)}
                    key={key}
                  >
                    {label}
                  </button>
                ))}
              </fieldset>
            </div>
          </details>
          <button type="button" className="listing-filters__show-results" onClick={() => {
            setMobileFiltersOpen(false);
            filterToggleRef.current?.focus();
          }}>دیدن نتایج</button>
          </div>
        </section>
        <div id="catalog-results" tabIndex={-1} className="listing-results" role="status" aria-live="polite">
          {loading ? "در حال دریافت نتایج" : error && !error.showPrevious ? "دریافت نتایج ناموفق بود" : total > 0
            ? `نمایش ${formatNumber(page * LISTINGS_PAGE_SIZE + 1)} تا ${formatNumber(page * LISTINGS_PAGE_SIZE + filtered.length)} از ${formatNumber(total)} آگهی منطبق`
            : "آگهی منطبقی پیدا نشد"}
        </div>
        {loading && (
          <div className="location-state">در حال بارگذاری آگهی‌ها…</div>
        )}
        {error && (
          <div className="location-state location-state--error">
            {error.showPrevious
              ? "به‌روزرسانی انجام نشد. آخرین نتیجه نمایش داده می‌شود و به‌روزرسانی دوباره انجام خواهد شد."
              : `بارگذاری ناموفق بود: ${error.message}`}
          </div>
        )}
        {!loading && (!error || error.showPrevious) && (
          <section className="catalog-grid" aria-label="نتایج آگهی‌ها">
            {filtered.map((listing) => (
              <ListingCard listing={listing} key={listing.token} assignments={assignments} />
            ))}
            {!filtered.length && (
              <div className="catalog-empty">
                <Icon name="database" size={32} />
                <h2>آگهی منطبقی پیدا نشد</h2>
                <p>فیلترها را تغییر دهید یا پاک کنید.</p>
                <button type="button" onClick={reset}>
                  نمایش آگهی‌های فعال
                </button>
              </div>
            )}
          </section>
        )}
        {(!error || error.showPrevious) && pageCount > 1 && (
          <nav className="catalog-pagination" aria-label="صفحه‌بندی آگهی‌ها">
            <button type="button" disabled={loading || page === 0} onClick={() => goToPage(page - 1)}>
              صفحه قبل
            </button>
            <span>صفحه {formatNumber(page + 1)} از {formatNumber(pageCount)}</span>
            <button type="button" disabled={loading || page + 1 >= pageCount} onClick={() => goToPage(page + 1)}>
              صفحه بعد
            </button>
          </nav>
        )}
      </main>
      <AppFooter />
    </div>
  );
}
