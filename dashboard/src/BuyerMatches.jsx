import { useEffect, useState } from "react";
import { clamp, formatNumber, formatPercent, Icon } from "./shared.jsx";
import { amenityLabels } from "./listingLabels.js";
import "./BuyerMatches.css";

function MatchMetric({ label, value }) {
  return <div>
    <dt>{label}</dt>
    <dd>
      <strong>{formatPercent(value)}</strong>
      <span className="buyer-matches__meter" aria-hidden="true">
        <span style={{ width: `${clamp(value)}%` }} />
      </span>
    </dd>
  </div>;
}

export default function BuyerMatches({ token, onCount }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/catalog/${encodeURIComponent(token)}/matches`, {
          signal: controller.signal, credentials: "same-origin", cache: "no-store",
          headers: { accept: "application/json" },
        });
        if (controller.signal.aborted) return;
        if (response.status === 403) return setState({ status: "hidden" });
        if (response.status === 401) return setState({ status: "expired" });
        if (!response.ok) throw new Error("matches-unavailable");
        const { matches, truncated } = await response.json();
        if (!Array.isArray(matches)) throw new Error("invalid-matches");
        if (!controller.signal.aborted) {
          setState({ status: "ready", matches, truncated });
          onCount?.(matches.length);
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }
    void load();
    return () => controller.abort();
  }, [token, attempt, onCount]);

  if (state.status === "hidden") return null;
  const { status, matches, truncated } = state;
  return (
    <section id="owj-matches" className="saved-panel saved-panel--wide buyer-matches" dir="rtl"
      aria-labelledby="buyer-matches-heading" aria-busy={status === "loading"}>
      <header className="buyer-matches__head">
        <h2 id="buyer-matches-heading">خریداران من برای این ملک</h2>
        {!!matches?.length && <span role="status">{formatNumber(matches.length)} خریدار</span>}
      </header>
      {status === "loading" && <p role="status">در حال بررسی درخواست‌های خریداران شما…</p>}
      {status === "expired" && <p role="alert">
        برای مشاهدهٔ خریداران، دوباره وارد شوید. <a href={window.location.pathname}>ورود دوباره</a>
      </p>}
      {status === "error" && <div className="buyer-matches__error" role="alert">
        دریافت فهرست خریداران ممکن نشد.
        <button type="button" onClick={() => {
          setState({ status: "loading" });
          setAttempt(n => n + 1);
        }}><Icon name="refresh" size={16} />تلاش دوباره</button>
      </div>}
      {status === "ready" && <>
        {matches.length === 0 ? <p role="status">درخواست فعالی با حداقل ۷۰٪ تطابق و ۷۰٪ پوشش معیارها پیدا نشد.</p> : <>
          <p>درصد تطابق نشان می‌دهد این ملک چقدر با خواسته‌های خریدار همخوان است. پوشش معیارها نشان می‌دهد برای چه سهمی از خواسته‌ها اطلاعات کافی داریم.</p>
          <ol className="buyer-matches__list">
            {matches.map(match => (
              <li key={match.id}>
                <div>
                  <h3><bdi>{match.name || "خریدار بدون نام"}</bdi></h3>
                  {!!match.reasons?.length && <p>{match.reasons.map(reason =>
                    Object.hasOwn(amenityLabels, reason) ? amenityLabels[reason] : reason
                  ).join("، ")}</p>}
                </div>
                <dl>
                  <MatchMetric label="تطابق با ملک" value={match.score} />
                  <MatchMetric label="پوشش معیارها" value={match.evidencePercent} />
                </dl>
              </li>
            ))}
          </ol>
        </>}
        {truncated && <p role="status">فقط بخشی از نتایج نمایش داده می‌شود.</p>}
      </>}
    </section>
  );
}
