import { useState } from "react";
import { formatNumber, Icon } from "./shared.jsx";
import geography from "./tehran-regions.json";
import "./CatalogDistrictMap.css";

const compact = new Intl.NumberFormat("fa-IR", { notation: "compact", maximumFractionDigits: 0 });
const regionLabel = (region) => `منطقه ${formatNumber(region)}`;

function intensity(count, max) {
  if (!count) return 0;
  return Math.ceil(Math.sqrt(count / max) * 4);
}

function showResults() {
  const results = document.getElementById("catalog-results");
  results?.focus({ preventScroll: true });
  results?.scrollIntoView({ block: "start" });
}

export default function CatalogDistrictMap({ distribution, region, onChange, onRetry }) {
  const [highlight, setHighlight] = useState(null);
  const [tabStop, setTabStop] = useState(region || 1);
  const counts = new Map(distribution?.regions?.map((row) => [Number(row.region), row.count]));
  const known = Array.isArray(distribution?.regions);
  const max = Math.max(0, ...counts.values());
  const countFor = (number) => known ? counts.get(number) ?? 0 : null;
  const selectedCount = region ? countFor(region) : distribution?.total;
  const choose = (number) => {
    setTabStop(number || 1);
    onChange(number);
  };
  const buttonLabel = (number) => known
    ? `${regionLabel(number)}، ${formatNumber(countFor(number))} آگهی`
    : regionLabel(number);

  // The SVG is a single tab stop. The matching native buttons also work on
  // small screens where adjacent central districts are hard to tap precisely.
  function handleKey(event, number) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(number);
      return;
    }
    const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const length = geography.regions.length;
    const target = 1 + (number - 1 + step + length) % length;
    event.currentTarget.ownerSVGElement.querySelector(`[data-region="${target}"]`)?.focus();
  }

  return <section className="district-map" aria-labelledby="district-map-title">
    <div className="district-map__heading">
      <div>
        <h2 id="district-map-title">مناطق ۲۲گانهٔ تهران</h2>
        <p>برای فیلتر آگهی‌ها، یک منطقه را روی نقشه یا از فهرست انتخاب کنید.</p>
      </div>
      <button type="button" className="district-map__reset" onClick={() => choose(null)} disabled={!region}>
        همهٔ مناطق
      </button>
    </div>
    <div className="district-map__body">
      <div className="district-map__plot">
        <svg viewBox={geography.viewBox} className="district-map__svg" role="group"
          aria-label="نقشهٔ تهران، انتخاب منطقه با کلیدهای جهت و ورود">
          {geography.regions.map(({ region: number, center: [x, y], path }) => {
            const count = countFor(number);
            return <g key={number} data-region={number} data-level={intensity(count, max)}
              data-highlight={highlight === number} role="button" aria-pressed={region === number}
              aria-label={buttonLabel(number)} tabIndex={tabStop === number ? 0 : -1}
              onMouseEnter={() => setHighlight(number)} onMouseLeave={() => setHighlight(null)}
              onFocus={() => { setTabStop(number); setHighlight(number); }} onBlur={() => setHighlight(null)}
              onClick={() => choose(number)} onKeyDown={(event) => handleKey(event, number)}>
              <title>{buttonLabel(number)}</title>
              <path d={path} />
              <text className="district-map__number" x={x} y={y}>{formatNumber(number)}</text>
              {known && <text className="district-map__count" x={x} y={y + 22}>
                {count >= 10000 ? compact.format(count) : formatNumber(count)}
              </text>}
            </g>;
          })}
        </svg>
        <div className="district-map__legend">
          {known && <span className="district-map__scale">
            {max ? <>
              کمترین
              <span aria-hidden="true">{[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)}</span>
              بیشترین ({formatNumber(max)} آگهی)
            </> : "هیچ آگهی منطبقی در این مناطق نیست"}
          </span>}
          <a dir="ltr" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
            © OpenStreetMap
          </a>
        </div>
      </div>
      <div className="district-map__list" role="group" aria-label="تعداد آگهی‌ها به تفکیک منطقه">
        {geography.regions.map(({ region: number }) => (
          <button type="button" key={number} aria-pressed={region === number} aria-label={buttonLabel(number)}
            data-highlight={highlight === number} onClick={() => choose(number)}
            onMouseEnter={() => setHighlight(number)} onMouseLeave={() => setHighlight(null)}
            onFocus={() => setHighlight(number)} onBlur={() => setHighlight(null)}>
            <span>{regionLabel(number)}</span>
            <strong>{formatNumber(countFor(number))}</strong>
          </button>
        ))}
      </div>
    </div>
    <div className="district-map__summary">
      <div role="status" aria-live="polite">
        {!distribution ? "در حال دریافت آمار مناطق…" : distribution.failed
          ? <>آمار مناطق در دسترس نیست. <button type="button" onClick={onRetry}>تلاش دوباره</button></>
          : <><strong>{region ? regionLabel(region) : "همهٔ مناطق"}</strong> · {formatNumber(selectedCount)} آگهی منطبق</>}
      </div>
      <button type="button" className="district-map__results" onClick={showResults}>
        مشاهدهٔ نتایج <Icon name="back" size={17} />
      </button>
    </div>
  </section>;
}
