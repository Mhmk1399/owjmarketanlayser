import { useEffect, useRef, useState } from "react";
import "./DivarConnection.css";

const endpoint = "/divar/v1/connection";
const messages = {
  "rate-limited": "تعداد درخواست‌های اتصال زیاد است. یک دقیقه دیگر تلاش کنید.",
  loading: "در حال بررسی اتصال به دیوار…",
  unavailable: "اتصال حساب دیوار برای این سامانه فعال نیست.",
  disconnected: "حساب دیوار متصل نیست.",
  connected: "حساب دیوار متصل است.",
  expired: "اتصال حساب دیوار منقضی شده است. دوباره حساب را متصل کنید.",
  "sign-in-required": "نشست اوج ملک منقضی شده است. برای ورود دوباره همین صفحه را بازخوانی کنید.",
  "permission-denied": "مجوز اتصال حساب دیوار تأیید نشد.",
  "temporary-failure": "بررسی یا تغییر اتصال دیوار ممکن نشد. دوباره تلاش کنید.",
};
const callbackMessages = {
  cancelled: "اتصال حساب دیوار لغو شد.",
  "authorization-expired": "مهلت درخواست اتصال دیوار تمام شد. دوباره تلاش کنید.",
  "permission-denied": messages["permission-denied"],
  "temporary-failure": messages["temporary-failure"],
};

async function connectionRequest(method, options = {}) {
  const { signal, listingToken } = options;
  const response = await fetch(endpoint, {
    method, signal, credentials: "same-origin", cache: "no-store",
    headers: { accept: "application/json", ...(listingToken ? { "content-type": "application/json" } : {}) },
    ...(listingToken ? { body: JSON.stringify({ listingToken }) } : {}),
  });
  if (!response.ok) {
    const status = response.status === 429 ? "rate-limited" : response.status === 401 ? "sign-in-required"
      : response.status === 403 ? "permission-denied" : "temporary-failure";
    return { status };
  }
  return response.json();
}

export default function DivarConnection({ token, listingUrl }) {
  const [connection, setConnection] = useState({ status: "loading" });
  const [notice, setNotice] = useState(() => {
    const result = new URLSearchParams(window.location.search).get("divar");
    return Object.hasOwn(callbackMessages, result) ? callbackMessages[result] : "";
  });
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const cleanup = useRef(null);
  useEffect(() => () => cleanup.current?.(), []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("divar")) {
      const result = url.searchParams.get("divar");
      const channelName = sessionStorage.getItem("divar-callback");
      if (channelName && "BroadcastChannel" in window) {
        sessionStorage.removeItem("divar-callback");
        const channel = new BroadcastChannel(channelName);
        channel.postMessage(result);
        channel.close();
        window.close();
      }
      url.searchParams.delete("divar");
      window.history.replaceState(window.history.state, "", url);
    }
    const controller = new AbortController();
    connectionRequest("GET", { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setConnection(result);
    }).catch(() => {
      if (!controller.signal.aborted) setConnection({ status: "temporary-failure" });
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (connection.status !== "connected") return;
    const ms = Date.parse(connection.expiresAt) - Date.now();
    const timeout = window.setTimeout(() => setConnection({ status: "expired" }), Math.max(0, ms));
    return () => window.clearTimeout(timeout);
  }, [connection]);

  async function change(method) {
    setBusy(true);
    setNotice("");
    let popup;
    let channel;
    let timer;
    function close() {
      clearInterval(timer);
      channel?.close();
      popup?.close();
      cleanup.current = null;
    }
    try {
      if (method === "POST" && "BroadcastChannel" in window && window.crypto.randomUUID) {
        popup = window.open("about:blank", "_blank", "popup,width=480,height=720");
        if (popup) {
          popup.opener = null;
          channel = new BroadcastChannel(crypto.randomUUID());
          popup.sessionStorage.setItem("divar-callback", channel.name);
          cleanup.current = close;
        }
      }
      const result = await connectionRequest(method, method === "POST" ? { listingToken: token } : {});
      if (method === "POST" && result.authorizeUrl) {
        const target = new URL(result.authorizeUrl);
        if (target.origin !== "https://oauth.divar.ir" || target.pathname !== "/oauth2/auth") throw new Error("Invalid authorization URL");
        if (!popup) {
          window.location.assign(target.href);
          return;
        }
        if (popup.closed) {
          close();
          setNotice(callbackMessages.cancelled);
          setBusy(false);
          return;
        }
        const finish = outcome => {
          close();
          setNotice(Object.hasOwn(callbackMessages, outcome) ? callbackMessages[outcome] : "");
          setBusy(false);
          setRevision(value => value + 1);
        };
        channel.onmessage = event => finish(event.data);
        const deadline = Date.now() + 300_000;
        timer = window.setInterval(() => {
          if (popup.closed) finish("cancelled");
          else if (Date.now() >= deadline) finish("authorization-expired");
        }, 500);
        popup.location.replace(target.href);
        return;
      }
      if (["temporary-failure", "rate-limited"].includes(result.status)) setNotice(messages[result.status]);
      else setConnection(result);
    } catch {
      setNotice(messages["temporary-failure"]);
    }
    close();
    setBusy(false);
  }

  const { status } = connection;
  const connected = status === "connected";
  return <section className="owj-divar-connection" aria-label="تماس در دیوار">
    <h2>تماس در دیوار</h2>
    <p>نمایش شمارهٔ آگهی‌دهنده در این سامانه در دسترس نیست. گزینه‌های تماس را در خود دیوار بررسی کنید.</p>
    <div className="owj-divar-connection__actions">
      <a href={listingUrl} target="_blank" rel="noreferrer">باز کردن آگهی در دیوار</a>
      {!["loading", "unavailable", "sign-in-required", "temporary-failure", "permission-denied"].includes(status) && <>
        <button type="button" disabled={busy} onClick={() => void change("POST")}>
          {connected || status === "expired" ? "اتصال دوباره به دیوار" : "اتصال حساب دیوار"}
        </button>
        {(connected || status === "expired") && <button type="button" disabled={busy} onClick={() => void change("DELETE")}>
          قطع اتصال
        </button>}
      </>}
      {status === "sign-in-required" && <button type="button" onClick={() => window.location.reload()}>بازخوانی صفحه</button>}
      {status === "temporary-failure" && <button type="button" onClick={() => {
        setConnection({ status: "loading" });
        setRevision(value => value + 1);
      }}>تلاش دوباره</button>}
    </div>
    <p role="status">{busy ? "در حال انجام درخواست…" : [messages[status], notice].filter(Boolean).join(" ")}</p>
  </section>;
}
