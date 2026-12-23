"use client";
import { listingTitle } from "./listingLabels.js";
import { ListingAssignment, useListingAssignments } from "./ListingAssignment.jsx";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppHeader,
  Icon,
  T,
  formatMoney,
  formatNumber,
  injectGlobalCSS,
} from "./shared.jsx";

const typeLabels = { 0: "کشور", 1: "استان", 2: "شهر", 4: "محله / منطقه" };

// Display-only localization: API values, state, filter and URLs stay untouched.
function persianDigits(value) {
  return String(value ?? "").replace(
    /[0-9]/g,
    (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)],
  );
}

/*
 * Self-contained, component-scoped CSS.
 * No .css file, CSS module, Tailwind dependency or changed API behavior.
 */
const LOCATION_CSS = `
  .owj-location-page {
    min-height: 100svh;
    width: 100%;
    min-width: 0;
    overflow-x: clip;
    background: #f7f8fa;
    color: #202127;
    direction: rtl;
    font-family: var(--font-family);
    font-size: 14px;
    line-height: 1.8;
    -webkit-font-smoothing: antialiased;
  }
  .owj-location-page *,
  .owj-location-page *::before,
  .owj-location-page *::after { box-sizing: border-box; }
  .owj-location-page a { color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; }
  .owj-location-page button,
  .owj-location-page input { font: inherit; }
  .owj-location-page a:focus-visible,
  .owj-location-page input:focus-visible,
  .owj-location-page button:focus-visible {
    outline: 3px solid rgba(102,48,141,.28);
    outline-offset: 3px;
  }
  .owj-location-page .location-main {
    width: 100%;
    max-width: 1320px;
    margin: 0 auto;
    padding: 30px 28px 90px;
    min-width: 0;
  }

  /* Breadcrumb trail */
  .owj-location-page .breadcrumbs {
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    overflow-x: auto;
    white-space: nowrap;
    scrollbar-width: none;
    padding: 0 1px 12px;
    margin-bottom: 10px;
    font-size: 12px;
    color: #6b707b;
  }
  .owj-location-page .breadcrumbs::-webkit-scrollbar { display: none; }
  .owj-location-page .breadcrumbs > span {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    flex: none;
  }
  .owj-location-page .breadcrumbs b {
    color: #a2a6b0;
    font-size: 20px;
    font-weight: 400;
    line-height: 1;
  }
  .owj-location-page .breadcrumbs a {
    padding: 3px 5px;
    border-radius: 7px;
    transition: color .18s ease, background .18s ease;
  }
  .owj-location-page .breadcrumbs a:hover {
    color: #66308d;
    background: #f4eef8;
  }
  .owj-location-page .breadcrumbs a[aria-current="page"] {
    color: #202127;
    font-weight: 800;
  }

  /* Hero */
  .owj-location-page .location-hero {
    position: relative;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 26px;
    min-width: 0;
    padding: 33px 36px;
    background: #fff;
    border: 1px solid #eceef1;
    border-radius: 22px;
    box-shadow: 0 4px 20px rgba(24,31,41,.025);
    overflow: hidden;
    margin: 0 0 19px;
  }
  .owj-location-page .location-hero::before {
    content: "";
    position: absolute;
    top: 32px;
    right: 0;
    width: 4px;
    height: 57px;
    border-radius: 4px 0 0 4px;
    background: #66308d;
  }
  .owj-location-page .location-hero > div {
    flex: 1;
    min-width: 0;
  }
  .owj-location-page .location-kicker {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-bottom: 10px;
    color: #66308d;
    font-size: 12px;
    font-weight: 800;
  }
  .owj-location-page .location-kicker svg { color: #66308d; }
  .owj-location-page .location-hero h1 {
    margin: 0 0 9px;
    font-size: clamp(27px, 3.4vw, 40px);
    letter-spacing: -.4px;
    line-height: 1.45;
    font-weight: 900;
    color: #17191f;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-hero p {
    margin: 0;
    max-width: 580px;
    color: #666b75;
    font-size: 13px;
    line-height: 2;
  }
  .owj-location-page .tehran-shortcut {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    flex-shrink: 0;
    min-height: 46px;
    padding: 10px 15px;
    border-radius: 12px;
    border: 1px solid #e9daef;
    background: #f7f2fa;
    color: #66308d;
    font-size: 12px;
    font-weight: 800;
    transition: border-color .18s ease, background .18s ease, transform .18s ease;
  }
  .owj-location-page .tehran-shortcut:hover {
    background: #f1e8f6;
    border-color: #d8c1e6;
    transform: translateY(-1px);
  }
  .owj-location-page .tehran-shortcut svg { transform: scaleX(-1); }

  /* Four market summary cards */
  .owj-location-page .location-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 13px;
    margin: 0 0 18px;
  }
  .owj-location-page .location-stat {
    min-width: 0;
    min-height: 130px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 13px;
    padding: 22px;
    background: #fff;
    border: 1px solid #eceef1;
    border-radius: 18px;
    box-shadow: 0 2px 14px rgba(24,31,41,.02);
  }
  .owj-location-page .location-stat > span {
    color: #6b707b;
    font-size: 12px;
    font-weight: 600;
  }
  .owj-location-page .location-stat strong {
    color: #17191f;
    font-size: clamp(19px, 1.9vw, 26px);
    line-height: 1.65;
    font-weight: 900;
    letter-spacing: -.25px;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
  }

  /* Score distribution */
  .owj-location-page .score-distribution {
    padding: 23px 24px 20px;
    background: #fff;
    border: 1px solid #eceef1;
    border-radius: 18px;
    margin-bottom: 38px;
  }
  .owj-location-page .score-distribution__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 17px;
  }
  .owj-location-page .score-distribution__head h2 {
    font-size: 14px;
    line-height: 1.6;
    color: #252830;
    margin: 0;
    font-weight: 800;
  }
  .owj-location-page .score-distribution__head small {
    font-size: 11px;
    color: var(--market-muted-on-light);
  }
  .owj-location-page .score-distribution__bar {
    width: 100%;
    min-height: 13px;
    display: flex;
    direction: rtl;
    overflow: hidden;
    gap: 0;
    background: #edeff2;
    border-radius: 99px;
  }
  .owj-location-page .score-distribution__bar span {
    display: block;
    min-height: 13px;
    flex: none;
    transition: width .4s ease;
  }
  .owj-location-page .score-distribution__legend {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 11px;
    margin-top: 18px;
  }
  .owj-location-page .score-distribution__legend > span {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 7px;
    min-width: 0;
    color: #5e626d;
    font-size: 11px;
    line-height: 1.7;
    font-weight: 600;
  }
  .owj-location-page .score-distribution__legend i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    display: inline-block;
    flex: none;
  }

  /* Section headings and controls */
  .owj-location-page .location-section { margin: 0 0 38px; min-width: 0; }
  .owj-location-page .location-section__head {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 16px 24px;
    min-width: 0;
    margin: 0 0 18px;
  }
  .owj-location-page .location-section__head > div:first-child { min-width: 0; }
  .owj-location-page .location-section__head > div:first-child > span {
    display: block;
    font-size: 12px;
    font-weight: 800;
    color: #087a6e;
    margin-bottom: 3px;
  }
  .owj-location-page .location-section__head h2 {
    margin: 0;
    font-size: clamp(19px, 2.3vw, 25px);
    color: #17191f;
    font-weight: 900;
    line-height: 1.55;
  }
  .owj-location-page .location-section__head > small {
    flex: none;
    font-size: 12px;
    color: #767b85;
    line-height: 1.8;
  }
  .owj-location-page .location-search {
    width: min(350px, 100%);
    min-height: 49px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 0 14px;
    color: #767c87;
    background: #fff;
    border: 1px solid #dde0e6;
    border-radius: 13px;
    transition: border-color .18s ease, box-shadow .18s ease;
    cursor: text;
  }
  .owj-location-page .location-search:focus-within {
    border-color: #ac89c5;
    box-shadow: 0 0 0 3px rgba(102,48,141,.08);
  }
  .owj-location-page .location-search input {
    width: 100%;
    min-width: 0;
    min-height: 45px;
    border: 0;
    background: none;
    outline: none;
    box-shadow: none;
    color: #202127;
    font-size: 16px;
    direction: rtl;
  }
  .owj-location-page .location-search input::placeholder {
    opacity: 1;
    color: var(--market-muted-on-light);
    font-size: 13px;
  }
  .owj-location-page .sr-only {
    position: absolute !important;
    width: 1px !important;
    height: 1px !important;
    padding: 0 !important;
    margin: -1px !important;
    overflow: hidden !important;
    clip: rect(0, 0, 0, 0) !important;
    white-space: nowrap !important;
    border: 0 !important;
  }

  /* Navigable location cards */
  .owj-location-page .place-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 13px;
  }
  .owj-location-page .place-card {
    display: flex;
    flex-direction: column;
    gap: 0;
    min-width: 0;
    min-height: 187px;
    padding: 0;
    background: #fff;
    border: 1px solid #e9ebef;
    border-radius: 17px;
    box-shadow: 0 2px 12px rgba(24,31,41,.018);
    transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease;
  }
  .owj-location-page .place-card__link {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    padding: 20px 22px 18px;
  }
  .owj-location-page .place-card:hover {
    transform: translateY(-2px);
    border-color: #d9c8e4;
    box-shadow: 0 8px 24px rgba(27,28,37,.055);
  }
  .owj-location-page .place-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    gap: 10px;
  }
  .owj-location-page .place-card__type {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: #6b707b;
    font-size: 11px;
    font-weight: 700;
  }
  .owj-location-page .place-card__type svg { color: #82569f; }
  .owj-location-page .place-card__arrow {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    background: #f5f5f8;
    color: #7c828e;
    border-radius: 9px;
    flex: none;
    transform: scaleX(-1);
    transition: background .18s ease, color .18s ease;
  }
  .owj-location-page .place-card:hover .place-card__arrow {
    background: #f4eef8;
    color: #66308d;
  }
  .owj-location-page .place-card h3 {
    font-size: 18px;
    line-height: 1.5;
    font-weight: 800;
    color: #202127;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .owj-location-page .place-card__slug {
    font-size: 11px;
    font-weight: 500;
    color: var(--market-muted-on-light);
    text-align: right;
    max-width: 100%;
    direction: ltr;
    unicode-bidi: plaintext;
    overflow-wrap: anywhere;
    margin-top: 4px;
  }
  .owj-location-page .place-card__bottom {
    display: flex;
    align-items: end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
    border-top: 1px solid #f0f0f3;
    margin-top: auto;
    padding-top: 14px;
    min-width: 0;
  }
  .owj-location-page .place-card__count {
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    white-space: nowrap;
  }
  .owj-location-page .place-card__count strong {
    color: #202127;
    font-size: 18px;
    font-weight: 900;
    line-height: 1.4;
  }
  .owj-location-page .place-card__count span {
    color: #727681;
    font-size: 11px;
    font-weight: 600;
  }
  .owj-location-page .place-card__price {
    display: inline-block;
    color: #5e646e;
    font-size: 11px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }
  .owj-location-page .place-card__action-wrap {
    padding: 0 22px 18px;
  }
  .owj-location-page .place-card__crawl-button {
    width: 100%;
    min-height: 44px;
    padding: 8px 12px;
    border: 1px solid #e1d2ea;
    border-radius: 11px;
    background: #f7f2fa;
    color: #66308d;
    font: inherit;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
    transition: background .18s ease, border-color .18s ease, color .18s ease;
  }
  .owj-location-page .place-card__crawl-button:hover:not(:disabled) {
    background: #efe4f5;
    border-color: #cdb3dc;
  }
  .owj-location-page .place-card__crawl-button:disabled {
    cursor: wait;
    opacity: .72;
  }
  .owj-location-page .place-card__job-status {
    display: block;
    min-height: 24px;
    margin-top: 7px;
    color: #646975;
    font-size: 11px;
    line-height: 1.8;
  }
  .owj-location-page .place-card__job-status--error { color: #a23a45; }
  .owj-location-page .place-card__job-status--success { color: #167665; }

  /* Listing list */
  .owj-location-page .location-listings {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .owj-location-page .location-listing {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, .85fr) 65px;
    align-items: center;
    gap: 14px 22px;
    min-width: 0;
    min-height: 108px;
    padding: 19px 22px;
    border-radius: inherit;
    color: #1a3029;
  }
  .owj-location-page .location-listing-card {
    background: #fff;
    border: 1px solid #d9e4df;
    border-radius: 16px;
    box-shadow: 0 3px 14px #102e280b;
  }
  .owj-location-page .location-listing:hover h3 { color: #0c6856; text-decoration: underline; }
  .owj-location-page .location-listing:focus-visible { outline: 2px solid #14745f; outline-offset: 2px; }
  .owj-location-page .location-listing-card > .owj-assignment {
    padding: 9px 18px;
    margin: 0;
    border-top: 1px solid #dce8e1;
    border-radius: 0 0 16px 16px;
    background: #f7faf8;
  }
  .owj-location-page .location-listing > div { min-width: 0; }
  .owj-location-page .location-listing__main h3 {
    margin: 0 0 8px;
    color: #202127;
    font-size: 16px;
    font-weight: 800;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-listing__main p {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    margin: 0;
    color: var(--market-muted-on-light);
    font-size: 12px;
    line-height: 1.8;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-listing__main p svg { color: #9da1a9; }
  .owj-location-page .location-listing__prices {
    display: flex;
    flex-direction: column;
    gap: 5px;
    align-items: flex-start;
    min-width: 0;
  }
  .owj-location-page .location-listing__prices strong {
    font-size: 16px;
    font-weight: 900;
    color: #164d40;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-listing__prices span {
    font-size: 12px;
    color: var(--market-muted-on-light);
    line-height: 1.75;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-listing__score-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .owj-location-page .location-listing__score-wrap > span {
    font-size: 10px;
    font-weight: 600;
    color: #7d818c;
  }
  .owj-location-page .location-score {
    display: grid;
    place-items: center;
    width: 58px;
    min-height: 48px;
    padding: 8px 4px;
    border-radius: 11px;
    background: #e6f3ec;
    color: #155641;
    font-size: 17px;
    line-height: 1.45;
    font-weight: 900;
    text-align: center;
  }

  /* Loading, API error and empty states */
  .owj-location-page .location-state,
  .owj-location-page .location-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 12px;
    min-height: 142px;
    padding: 28px 20px;
    border-radius: 17px;
    background: #fff;
    border: 1px solid #edeef1;
    color: #6b707b;
    font-size: 13px;
    font-weight: 600;
    text-align: center;
    line-height: 1.9;
    overflow-wrap: anywhere;
  }
  .owj-location-page .location-state { min-height: 230px; }
  .owj-location-page .location-state--error {
    border-color: #f0d8dc;
    color: #a43442;
    background: #fffafa;
  }
  .owj-location-page .location-state__dots {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
  .owj-location-page .location-state__dots span {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #66308d;
    animation: owjLocationDot 1.2s ease-in-out infinite;
  }
  .owj-location-page .location-state__dots span:nth-child(2) { animation-delay: .15s; background: #01ae9b; }
  .owj-location-page .location-state__dots span:nth-child(3) { animation-delay: .3s; }
  @keyframes owjLocationDot {
    0%, 80%, 100% { transform: scale(.65); opacity: .35; }
    40% { transform: scale(1); opacity: 1; }
  }

  @media (max-width: 1060px) {
    .owj-location-page .location-main { padding: 23px 20px 64px; }
    .owj-location-page .location-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .owj-location-page .place-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .owj-location-page .score-distribution__legend { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 767px) {
    .owj-location-page .location-main { padding: 19px 16px 52px; }
    .owj-location-page .breadcrumbs { margin-bottom: 9px; font-size: 11px; }
    .owj-location-page .location-hero {
      flex-direction: column;
      align-items: stretch;
      gap: 18px;
      padding: 23px 20px;
      border-radius: 18px;
    }
    .owj-location-page .location-hero::before { top: 23px; height: 45px; }
    .owj-location-page .location-hero h1 { font-size: 28px; }
    .owj-location-page .location-hero p { font-size: 12px; }
    .owj-location-page .tehran-shortcut { width: 100%; min-height: 46px; }
    .owj-location-page .location-stats { gap: 10px; margin-bottom: 12px; }
    .owj-location-page .location-stat { min-height: 112px; padding: 16px; border-radius: 15px; }
    .owj-location-page .location-stat strong { font-size: 19px; }
    .owj-location-page .score-distribution { padding: 18px 16px; margin-bottom: 30px; }
    .owj-location-page .score-distribution__legend { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px; }
    .owj-location-page .location-section { margin-bottom: 29px; }
    .owj-location-page .location-section__head { flex-direction: column; align-items: stretch; gap: 12px; }
    .owj-location-page .location-section__head h2 { font-size: 21px; }
    .owj-location-page .location-search { width: 100%; min-height: 50px; }
    .owj-location-page .place-grid { grid-template-columns: minmax(0, 1fr); gap: 10px; }
    .owj-location-page .place-card {
      min-height: 166px;
      border-radius: 15px;
    }
    .owj-location-page .place-card__link { padding: 17px 18px 16px; }
    .owj-location-page .place-card__action-wrap { padding: 0 18px 16px; }
    .owj-location-page .place-card h3 { font-size: 17px; }
    .owj-location-page .location-listings { gap: 10px; }
    .owj-location-page .location-listing {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: "main main" "price score";
      align-items: center;
      gap: 12px 14px;
      padding: 17px;
      border-radius: 15px;
    }
    .owj-location-page .location-listing__main {
      grid-area: main;
      padding-bottom: 11px;
      border-bottom: 1px solid #f0f0f3;
    }
    .owj-location-page .location-listing__prices { grid-area: price; }
    .owj-location-page .location-listing__score-wrap { grid-area: score; }
    .owj-location-page .location-listing__main h3 { margin-bottom: 5px; }
    .owj-location-page .location-listing__prices strong { font-size: 15px; }
    .owj-location-page .location-score { width: 55px; min-height: 46px; }
  }
  @media (max-width: 390px) {
    .owj-location-page .location-main { padding-inline: 12px; }
    .owj-location-page .location-stat { padding: 14px 12px; }
    .owj-location-page .location-stat > span { font-size: 11px; }
    .owj-location-page .location-stat strong { font-size: 17px; }
    .owj-location-page .score-distribution__legend > span { font-size: 10px; }
    .owj-location-page .location-listing { padding: 15px 13px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .owj-location-page .location-state__dots span { animation: none; }
    .owj-location-page .place-card,
    .owj-location-page .location-listing,
    .owj-location-page .tehran-shortcut { transition: none; }
  }
`;

function Stat({ label, value, accent = T.text }) {
  return (
    <article className="location-stat">
      <span>{label}</span>
      <strong style={{ color: accent }}>{value}</strong>
    </article>
  );
}

function ScoreDistribution({ data, total }) {
  const bands = [
    ["strong", "قوی", T.green],
    ["promising", "امیدبخش", T.secondary],
    ["fair", "متوسط", T.orange],
    ["weak", "ضعیف", T.red],
    ["unscored", "بدون امتیاز", T.textMuted],
  ];

  return (
    <section className="score-distribution" aria-label="توزیع امتیاز آگهی‌ها">
      <div className="score-distribution__head">
        <h2>توزیع امتیاز آگهی‌ها</h2>
        <small>پراکندگی آگهی‌ها بر اساس امتیاز</small>
      </div>
      <div className="score-distribution__bar">
        {bands.map(([key, label, color]) =>
          data?.[key] ? (
            <span
              key={key}
              title={`${label}: ${formatNumber(data[key])}`}
              style={{
                width: `${(data[key] / Math.max(total, 1)) * 100}%`,
                background: color,
              }}
            />
          ) : null,
        )}
      </div>
      <div className="score-distribution__legend">
        {bands.map(([key, label, color]) => (
          <span key={key}>
            <i style={{ background: color }} />
            {label}: {formatNumber(data?.[key] || 0)}
          </span>
        ))}
      </div>
    </section>
  );
}

export default function LocationExplorer({ slug = "iran" }) {
  injectGlobalCSS();

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [areaJobs, setAreaJobs] = useState({});
  const assignments = useListingAssignments((data?.listings || []).map(item => item.token));

  const refreshLocation = useCallback(async (signal) => {
    const response = await fetch(`/locations/${encodeURIComponent(slug)}`, {
      signal,
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const next = await response.json();
    setData(next);
    setError(null);
  }, [slug]);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError(null);
    refreshLocation(controller.signal)
      .catch((caught) => {
        if (caught.name !== "AbortError") setError(caught.message);
      });
    return () => controller.abort();
  }, [refreshLocation]);

  const activeJobIds = useMemo(() => Object.values(areaJobs)
    .filter((entry) => entry.job?.jobId && ["queued", "starting", "discovering", "processing"].includes(entry.job.status))
    .map((entry) => entry.job.jobId)
    .sort(), [areaJobs]);
  const activeJobKey = activeJobIds.join(",");

  useEffect(() => {
    if (!activeJobKey) return undefined;
    const controller = new AbortController();
    const poll = async () => {
      let completed = false;
      await Promise.all(activeJobIds.map(async (jobId) => {
        try {
          const response = await fetch(`/area-crawl-jobs/${encodeURIComponent(jobId)}`, {
            signal: controller.signal,
            headers: { accept: "application/json" },
          });
          if (!response.ok) return;
          const { job } = await response.json();
          setAreaJobs((current) => ({
            ...current,
            [job.area.id]: {
              job,
              error: job.status === "failed" || job.status === "stopped"
                ? "جستجوی محله کامل نشد؛ می‌توانید دوباره تلاش کنید."
                : null,
            },
          }));
          if (["completed", "failed", "stopped"].includes(job.status)) completed = true;
        } catch (caught) {
          if (caught.name !== "AbortError") {
            setAreaJobs((current) => {
              const areaId = Object.keys(current).find((key) => current[key].job?.jobId === jobId);
              return areaId ? { ...current, [areaId]: { ...current[areaId], error: "وضعیت کار قابل دریافت نیست؛ دوباره تلاش می‌شود." } } : current;
            });
          }
        }
      }));
      if (completed) refreshLocation(controller.signal).catch(() => {});
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [activeJobKey, refreshLocation]);

  const startAreaJob = useCallback(async (item) => {
    setAreaJobs((current) => ({ ...current, [item.id]: { submitting: true, job: null, error: null } }));
    try {
      const response = await fetch("/area-crawl-jobs", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ areaId: item.id }),
      });
      const result = await response.json();
      if (!response.ok) {
        const message = result.reason === "area-job-cooldown"
            ? "این محله به‌تازگی بررسی شده است؛ برای جلوگیری از درخواست تکراری کمی بعد دوباره تلاش کنید."
            : result.reason === "platform-cooldown"
              ? "خزش به‌دلیل محدودیت منبع موقتاً متوقف است."
              : "ساخت کار جستجوی محله ناموفق بود؛ دوباره تلاش کنید.";
        setAreaJobs((current) => ({ ...current, [item.id]: { job: result.job || null, error: message } }));
        return;
      }
      setAreaJobs((current) => ({ ...current, [item.id]: { job: result.job, error: null } }));
    } catch {
      setAreaJobs((current) => ({ ...current, [item.id]: { job: null, error: "ارتباط با سرویس برقرار نشد؛ دوباره تلاش کنید." } }));
    }
  }, []);

  const children = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return (data?.children || []).filter(
      (item) =>
        !normalized ||
        `${item.name} ${item.slug}`
          .toLocaleLowerCase("fa")
          .includes(normalized),
    );
  }, [data, query]);

  return (
    <div className="location-page owj-location-page" dir="rtl">
      <style>{LOCATION_CSS}</style>
      <AppHeader active="locations" />

      <main id="main-content" tabIndex={-1} className="location-main">
        {!data && !error && (
          <div className="location-state" role="status" aria-live="polite">
            <div className="location-state__dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            در حال بارگذاری سلسله‌مراتب رسمی مناطق…
          </div>
        )}

        {error && (
          <div className="location-state location-state--error" role="alert">
            بارگذاری ناموفق بود: {persianDigits(error)}
          </div>
        )}

        {data && (
          <>
            <nav className="breadcrumbs" aria-label="مسیر مکان">
              {data.breadcrumb.map((item, index) => (
                <span key={item.id}>
                  {index > 0 && <b aria-hidden="true">‹</b>}
                  <a
                    href={`/explore/${item.slug}`}
                    aria-current={item.id === data.node.id ? "page" : undefined}
                  >
                    {persianDigits(item.name)}
                  </a>
                </span>
              ))}
            </nav>

            <header className="location-hero">
              <div>
                <span className="location-kicker">
                  <Icon name="location" size={17} />{" "}
                  {typeLabels[data.node.type]}
                </span>
                <h1>{persianDigits(data.node.name)}</h1>
                <p>
                  برای دیدن آگهی‌های هر محله، استان و شهر را انتخاب کنید.
                </p>
              </div>
              {data.node.slug !== "tehran" && (
                <a className="tehran-shortcut" href="/explore/tehran">
                  رفتن مستقیم به تهران
                  <Icon name="arrow" size={16} />
                </a>
              )}
            </header>

            <section className="location-stats" aria-label="خلاصه بازار">
              <Stat
                label="تعداد آگهی"
                value={formatNumber(data.summary.listingCount)}
                accent={T.secondaryDark}
              />
              <Stat
                label="میانه قیمت"
                value={formatMoney(data.summary.medianPrice)}
              />
              <Stat
                label="میانه هر متر"
                value={formatMoney(data.summary.medianPricePerMeter)}
              />
              <Stat
                label="میانگین امتیاز"
                value={
                  data.summary.averageScore === null
                    ? "—"
                    : formatNumber(data.summary.averageScore)
                }
                accent={T.primaryPale}
              />
            </section>

            <ScoreDistribution
              data={data.summary.scoreDistribution}
              total={data.summary.listingCount}
            />

            {!!data.children.length && (
              <section className="location-section">
                <div className="location-section__head">
                  <div>
                    <span>سطح بعدی</span>
                    <h2>
                      {data.node.type === "1"
                        ? "شهرها"
                        : data.node.type === "2"
                          ? "محله‌ها و مناطق"
                          : "استان‌ها"}
                    </h2>
                  </div>
                  <label className="location-search">
                    <span className="sr-only">جستجوی مکان</span>
                    <Icon name="location" size={17} />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="جستجوی نام یا شناسه…"
                    />
                  </label>
                </div>
                <div className="place-grid">
                  {children.map((item) => {
                    const areaJob = areaJobs[item.id] || {};
                    const jobRunning = areaJob.submitting || ["queued", "starting", "discovering", "processing"].includes(areaJob.job?.status);
                    const jobSucceeded = areaJob.job?.status === "completed";
                    return (
                    <article className="place-card" key={item.id}>
                      <a className="place-card__link" href={`/explore/${item.slug}`}>
                      <div className="place-card__top">
                        <span className="place-card__type">
                          <Icon name="location" size={15} />
                          {typeLabels[item.type]}
                        </span>
                        <span className="place-card__arrow">
                          <Icon name="arrow" size={16} />
                        </span>
                      </div>
                      <h3>{persianDigits(item.name)}</h3>
                      <small className="place-card__slug">
                        {persianDigits(item.slug)}
                      </small>
                      <div className="place-card__bottom">
                        <div className="place-card__count">
                          <strong>
                            {formatNumber(item.summary.listingCount)}
                          </strong>
                          <span>آگهی</span>
                        </div>
                        <small className="place-card__price">
                          {formatMoney(item.summary.medianPricePerMeter)} / متر
                        </small>
                      </div>
                      </a>
                      {data.node.type === "2" && item.type === "4" && (
                        <div className="place-card__action-wrap">
                          <button
                            className="place-card__crawl-button"
                            type="button"
                            disabled={jobRunning}
                            aria-busy={jobRunning ? "true" : undefined}
                            onClick={() => void startAreaJob(item)}
                          >
                            {areaJob.submitting
                              ? "در حال ساخت کار…"
                              : areaJob.job?.status === "queued"
                                ? "در صف اولویت خزش…"
                              : jobRunning
                                ? "در حال جستجوی این محله…"
                                : item.summary.listingCount === 0
                                  ? "یافتن آگهی‌های این محله"
                                  : "به‌روزرسانی این محله"}
                          </button>
                          <span
                            className={`place-card__job-status${areaJob.error ? " place-card__job-status--error" : jobSucceeded ? " place-card__job-status--success" : ""}`}
                            role={areaJob.error ? "alert" : "status"}
                            aria-live="polite"
                          >
                            {areaJob.error || (jobSucceeded
                              ? `${formatNumber(areaJob.job.successful)} آگهی بررسی شد؛ ${formatNumber(areaJob.job.newListings)} مورد تازه بود.`
                              : areaJob.job?.status === "queued"
                                ? areaJob.job.stage === "enrichment"
                                  ? "اطلاعات فایل‌های موجود پس از کشف محله‌ها و فایل‌های تازه تکمیل می‌شود."
                                  : "درخواست با اولویت در صف ذخیره شده است؛ وضعیت به‌روزرسانی می‌شود."
                              : jobRunning && areaJob.job
                                ? `${formatNumber(areaJob.job.processed)} از ${formatNumber(areaJob.job.discovered)} آگهی بررسی شده است.`
                                : "")}
                          </span>
                        </div>
                      )}
                    </article>
                  );})}
                </div>
                {!children.length && (
                  <div className="location-empty">
                    مکانی مطابق جستجو پیدا نشد.
                  </div>
                )}
              </section>
            )}

            <section className="location-section">
              <div className="location-section__head">
                <div>
                  <span>آگهی‌های منطبق</span>
                  <h2>فهرست آگهی‌ها</h2>
                </div>
                <small>حداکثر ۲۰۰ مورد تازه در این نما</small>
              </div>

              <div className="location-listings">
                {data.listings.map((item) => (
                  <article className="location-listing-card" key={item.token}>
                    <a
                      className="location-listing"
                      href={`/listing/${item.token}`}
                    >
                      <div className="location-listing__main">
                        <h3>{persianDigits(listingTitle(item.title))}</h3>
                        <p>
                          <Icon name="location" size={14} />
                          {persianDigits(
                            item.resolvedLocation?.name ||
                              item.neighborhood ||
                              "مکان نامشخص",
                          )}{" "}
                          · {formatNumber(item.area)} متر
                        </p>
                      </div>
                      <div className="location-listing__prices">
                        <strong>{formatMoney(item.price)}</strong>
                        <span>{formatMoney(item.pricePerMeter)} / متر</span>
                      </div>
                      <div className="location-listing__score-wrap">
                        <span>امتیاز</span>
                        <b className="location-score">
                          {item.score === null ? "—" : formatNumber(item.score)}
                        </b>
                      </div>
                    </a>
                    <ListingAssignment token={item.token} assignments={assignments} removed={item.lifecycle?.status === "removed"} />
                  </article>
                ))}
                {!data.listings.length && (
                  <div className="location-empty">
                    هنوز آگهی منطبق برای این مکان ذخیره نشده است.
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
