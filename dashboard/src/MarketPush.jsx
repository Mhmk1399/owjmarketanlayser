import { useEffect, useState } from "react";
import "./MarketPush.css";

function Bell() {
  return <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9M10 21a3 3 0 0 0 4 0" />
  </svg>;
}

export function MarketPushControl({ push }) {
  if (!push) return null;
  const { status, message, run } = push;
  const enabled = status === "enabled";
  const waiting = status === "checking" || status === "busy";
  return <section className="market-push" aria-label="اعلان پیشنهادهای بازار">
    <div className="market-push__summary"><Bell /><div>
      <strong>{enabled ? "اعلان پیشنهادهای ملک فعال است" : "اعلان ملک مناسب خریدار"}</strong>
      <p role="status">{message || "وقتی آگهی تازه‌ای با نیاز خریدار شما مطابقت داشت، روی همین دستگاه باخبر شوید."}</p>
    </div></div>
    <div className="market-push__actions">
      {enabled && <button type="button" onClick={() => void run("disable")}>خاموش کردن</button>}
      <button type="button" disabled={waiting} onClick={() => void run(enabled ? "test" : status === "ready" ? "enable" : "check")}>
        {waiting ? "در حال بررسی…" : enabled ? "ارسال آزمایشی" : status === "ready" ? "فعال‌سازی اعلان" : "بررسی دوباره"}
      </button>
    </div>
  </section>;
}

export function MarketPushBanner({ accountId }) {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker || !accountId) return;
    function receive({ data }) {
      if (data?.type === "OWJ_FOREGROUND_PUSH" && data.accountId === accountId &&
        /^\/(?:catalog|listing\/[a-z\d_-]{1,200})$/i.test(data.url)) setNotice(data);
    }
    worker.addEventListener("message", receive);
    return () => worker.removeEventListener("message", receive);
  }, [accountId]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(timeout);
  }, [notice]);
  if (!notice) return null;
  return <aside dir="rtl" className="market-push-banner" role="status">
    <Bell /><a href={notice.url}><strong>{notice.title}</strong><p>{notice.body}</p></a>
    <button type="button" aria-label="بستن اعلان" onClick={() => setNotice(null)}>×</button>
  </aside>;
}
