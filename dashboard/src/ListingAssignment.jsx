import { useCallback, useEffect, useRef, useState } from "react";
import { useAnalyticsSession } from "./AuthGate.jsx";
import { assignmentFailure } from "./assignmentFailure.js";
import "./ListingAssignment.css";

async function postAssignment(action, body, signal) {
  const response = await fetch(`/listing-assignments/${action}`, {
    method: "POST", credentials: "same-origin", cache: "no-store", signal,
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await assignmentFailure(response);
  const payload = await response.json();
  if (!Array.isArray(payload.listings)) throw new Error("Missing assignment summaries");
  return payload;
}

function panelLink(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function useListingAssignments(tokens) {
  const { session } = useAnalyticsSession();
  const subject = session?.subject;
  const tokenKey = JSON.stringify([...new Set(tokens.filter(Boolean))].sort());
  const [result, setResult] = useState(null);
  const [writes, setWrites] = useState({});
  const [trackingIds, setTrackingIds] = useState({});
  const inFlight = useRef(new Set());
  const readVersion = useRef(0);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);

  useEffect(() => {
    const ids = JSON.parse(tokenKey);
    if (!subject || !ids.length) return;
    const controller = new AbortController();
    const version = ++readVersion.current;
    async function read() {
      try {
        const rows = new Map();
        let myListingsUrl = null;
        for (let offset = 0; offset < ids.length; offset += 100) {
          const batch = await postAssignment("summary", { tokens: ids.slice(offset, offset + 100) }, controller.signal);
          myListingsUrl = panelLink(batch.myListingsUrl);
          batch.listings.forEach(row => rows.set(row.token, row));
        }
        if (!controller.signal.aborted && version === readVersion.current) setResult({ subject, rows, myListingsUrl });
      } catch (error) {
        if (controller.signal.aborted || version !== readVersion.current) return;
        setResult({ subject, denied: error.status === 401 || error.status === 403, error: true, requestId: error.requestId || "" });
      }
    }
    const timer = window.setTimeout(read, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [subject, tokenKey, revision]);

  const denied = result?.subject === subject && result?.denied;
  useEffect(() => {
    if (!subject || tokenKey === "[]") return;
    const refreshVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", refreshVisible);
    // Other colleagues can claim the same file while this page is open.
    const timer = denied ? undefined : window.setInterval(refreshVisible, 60000);
    return () => { window.removeEventListener("focus", refreshVisible); window.clearInterval(timer); };
  }, [subject, tokenKey, denied, refresh]);

  async function assign(token) {
    if (!subject || inFlight.current.has(token)) return;
    inFlight.current.add(token);
    setTrackingIds(previous => ({ ...previous, [token]: "" }));
    setWrites(previous => ({ ...previous, [token]: "pending" }));
    try {
      const payload = await postAssignment("assign", { token });
      const row = payload.listings.find(item => item.token === token && item.assignedToMe);
      if (!row) throw new Error("Assignment could not be confirmed");
      ++readVersion.current;
      setResult(previous => {
        const rows = new Map(previous?.subject === subject ? previous.rows : []);
        rows.set(token, row);
        return { subject, rows, myListingsUrl: panelLink(payload.myListingsUrl) };
      });
      setWrites(previous => ({ ...previous, [token]: undefined }));
      refresh();
    } catch (error) {
      setTrackingIds(previous => ({ ...previous, [token]: error.requestId || "" }));
      if (error.status === 401 || error.status === 403) {
        ++readVersion.current;
        setResult({ subject, denied: true });
      }
      setWrites(previous => ({ ...previous, [token]: error.status === 409 ? "removed" : "error" }));
    } finally {
      inFlight.current.delete(token);
    }
  }

  return { result: subject && result?.subject === subject ? result : null, writes, trackingIds, assign, refresh };
}

export function ListingAssignment({ token, assignments, removed = false }) {
  const { catalogOnly } = useAnalyticsSession();
  const { result, writes, trackingIds = {}, assign, refresh } = assignments;
  if (!result || result.denied) return null;
  if (result.error) return <div className="owj-assignment" role="alert"><span>دریافت وضعیت اختصاص ممکن نشد.{result.requestId && <> شناسه پیگیری: <code dir="ltr">{result.requestId}</code></>}</span><button type="button" className="owj-assignment-retry" onClick={refresh}>تلاش دوباره</button></div>;
  const row = result.rows.get(token);
  if (!row) return null;
  const state = writes[token];
  return <div className="owj-assignment" dir="rtl">
    {!catalogOnly && <p className="owj-assignment__people"><b>اختصاص‌یافته به</b>{" "}
      {row.assignees.length ? row.assignees.map(person => person.isMe ? `${person.name} (شما)` : person.name).join("، ") : "هنوز کسی این فایل را نگرفته است."}
    </p>}
    {row.assignedToMe
      ? result.myListingsUrl ? <a className="owj-assignment__link" href={result.myListingsUrl}>مشاهده در زونکن شخصی</a> : <span>در زونکن شخصی</span>
      : !removed && state !== "removed" && <button type="button" className="owj-assignment__assign" disabled={state === "pending"} onClick={() => void assign(token)}>
        {state === "pending" ? "در حال اختصاص…" : catalogOnly ? "افزودن به زونکن من" : "اختصاص به من"}
      </button>}
    {state === "error" && <span role="alert">تأیید اختصاص دریافت نشد؛ دوباره تلاش کنید.{trackingIds[token] && <> شناسه پیگیری: <code dir="ltr">{trackingIds[token]}</code></>}</span>}
    {state === "removed" && <span role="status">این فایل دیگر در دسترس نیست.</span>}
  </div>;
}
