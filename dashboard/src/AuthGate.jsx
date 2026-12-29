import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { disconnectPush, useDevicePush } from "./useDevicePush.js";
import { MarketPushBanner } from "./MarketPush.jsx";

const SessionContext = createContext({ session: null, isSuperadmin: false, logout: async () => {} });
export const KASHANO_ROUTE = /^\/kashano(?:\/([A-Za-z0-9_-]{1,192}))?\/?$/;
export const LISTING_ROUTE = /^\/listing\/([A-Za-z0-9_-]{1,200})\/?$/;

function marketTarget(path) {
  if (typeof path !== "string") return null;
  if (path.startsWith("/catalog?") && path.length <= 4096) {
    const query = new URLSearchParams(path.slice("/catalog?".length));
    if (!query.has("tab")) return "/catalog?" + query.toString();
  }
  if (path === "/catalog?tab=kashano") return "/kashano";
  if (/^\/explore(?:\/[^/]*)?\/?$/.test(path)) return "/catalog?map=1";
  if (/^\/buyer-matching\/?$/.test(path)) return "/catalog";
  if (["/catalog", "/catalog?map=1", "/catalog?tab=numbers", "/data-quality"].includes(path)
    || KASHANO_ROUTE.test(path) || LISTING_ROUTE.test(path)) return path;
  return null;
}

function isAdmin(session) {
  return session?.scopes?.includes("analytics:admin") === true && !session.scopes.includes("analytics:catalog");
}

function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomVerifier() {
  return base64Url(crypto.getRandomValues(new Uint8Array(48)));
}

async function challenge(verifier) {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

function callbackUri() {
  return `${window.location.origin}/auth/callback`;
}

function StatePage({ title, message, action = null, busy = false }) {
  return (
    <main className="analytics-auth-state" aria-busy={busy || undefined}>
      <section className="analytics-auth-card" role={busy ? "status" : "alert"} aria-live="polite">
        <span className="analytics-auth-mark" aria-hidden="true">اوج ملک</span>
        <h1>{title}</h1>
        <p>{message}</p>
        {action}
      </section>
    </main>
  );
}

function submitWebAuthorization(value) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = value.authorizeUrl;
  for (const [name, fieldValue] of Object.entries(value.fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = fieldValue;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

export function useAnalyticsSession() {
  return useContext(SessionContext);
}

export default function AuthGate({ children }) {
  const [state, setState] = useState({ kind: "loading" });
  const started = useRef(false);

  useEffect(() => {
    let cancelled = false;
    function authenticated(session) {
      if (cancelled) return;
      const path = window.location.pathname.replace(/\/$/, "");
      const adminPage = KASHANO_ROUTE.test(path) || path === "/data-quality" ||
        (path === "/catalog" && new URLSearchParams(window.location.search).get("tab") === "numbers");
      if (adminPage && !isAdmin(session)) history.replaceState({}, "", "/catalog");
      setState({ kind: "authenticated", session });
    }
    async function bootstrap() {
      try {
        const path = window.location.pathname;
        const query = new URLSearchParams(window.location.search);
        const next = path === "/catalog" && query.get("tab") === "kashano" ? "/kashano" : marketTarget(path);
        if (next && next !== path) history.replaceState({}, "", next);
        if (window.location.pathname === "/auth/callback") {
          const parameters = new URLSearchParams(window.location.search);
          const code = parameters.get("code");
          const returnedState = parameters.get("state");
          const pending = JSON.parse(sessionStorage.getItem("owj.analytics.auth") || "null");
          history.replaceState({}, "", "/");
          if (!code || !returnedState || !pending || pending.state !== returnedState) {
            throw Object.assign(new Error("پاسخ ورود با درخواست این مرورگر مطابقت ندارد."), { code: "invalid-authentication-state" });
          }
          sessionStorage.removeItem("owj.analytics.auth");
          const target = marketTarget(pending.marketTarget);
          if (target) history.replaceState({}, "", target);
          const response = await fetch("/auth/v1/analytics/session", {
            method: "POST", credentials: "same-origin",
            headers: { accept: "application/json", "content-type": "application/json" },
            body: JSON.stringify({ code, state: returnedState, codeVerifier: pending.verifier, redirectUri: pending.redirectUri }),
          });
          const body = await response.json().catch(() => ({}));
          if (cancelled) return;
          if (!response.ok) throw Object.assign(new Error(body.message || "ورود به سامانه تحلیل تکمیل نشد."), { code: body.error, status: response.status });
          authenticated(body);
          return;
        }

        const response = await fetch(`/auth/v1/analytics/session?redirectUri=${encodeURIComponent(callbackUri())}`, {
          credentials: "same-origin", headers: { accept: "application/json" },
        });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) throw Object.assign(new Error(body.message || "سرویس هویت وب در دسترس نیست."), { code: body.error, status: response.status });
        if (body.authenticated) {
          authenticated(body);
          return;
        }
        if (started.current) return;
        started.current = true;
        const verifier = randomVerifier();
        sessionStorage.setItem("owj.analytics.auth", JSON.stringify({
          state: body.state, verifier, redirectUri: body.redirectUri,
          marketTarget: marketTarget(window.location.pathname + window.location.search) || marketTarget(window.location.pathname),
        }));
        const codeChallenge = await challenge(verifier);
        if (cancelled) return;
        if (!cancelled) setState({ kind: body.reason === "session-expired" ? "expired-redirecting" : "redirecting" });
        submitWebAuthorization({ authorizeUrl: body.authorizeUrl, fields: {
          version: "1", redirectUri: body.redirectUri, state: body.state,
          codeChallenge, codeChallengeMethod: "S256",
        } });
      } catch (error) {
        if (!cancelled) setState({
          kind: error.status === 403 ? "unauthorized"
            : error.code === "session-expired" ? "expired" : "unavailable",
          message: error.message,
        });
      }
    }
    // Let Strict Mode clean up its first mount before consuming the single-use callback.
    queueMicrotask(() => { if (!cancelled) void bootstrap(); });
    return () => { cancelled = true; };
  }, []);

  const push = useDevicePush(state.session?.subject);
  const value = useMemo(() => ({
    session: state.session || null,
    catalogOnly: state.session?.scopes?.includes("analytics:catalog") === true,
    isSuperadmin: isAdmin(state.session),
    async logout() {
      await Promise.race([disconnectPush(), new Promise(resolve => setTimeout(resolve, 1200))]);
      await fetch("/auth/v1/analytics/logout", { method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: "{}" });
      sessionStorage.removeItem("owj.analytics.auth");
      window.location.assign("/");
    },
  }), [state.session]);

  useEffect(() => {
    const canOperate = Boolean(state.session?.scopes?.some((scope) => scope === "analytics:operate" || scope === "analytics:admin"));
    document.body.dataset.analyticsCanOperate = String(canOperate);
    return () => { delete document.body.dataset.analyticsCanOperate; };
  }, [state.session]);

  if (state.kind === "loading") return <StatePage busy title="در حال بررسی دسترسی" message="مجوز فعلی شما با سامانه وب اوج ملک بررسی می‌شود." />;
  if (state.kind === "redirecting") return <StatePage busy title="انتقال به ورود اوج ملک" message="برای تأیید هویت و مجوز تحلیل بازار به سامانه وب منتقل می‌شوید." />;
  if (state.kind === "expired-redirecting") return <StatePage busy title="نشست منقضی شده است" message="برای ادامه، مجوز شما دوباره از سامانه وب تأیید می‌شود." />;
  if (state.kind === "unauthorized") return <StatePage title="دسترسی مجاز نیست" message={state.message || "حساب فعلی مجوز استفاده از تحلیل بازار را ندارد."} />;
  if (state.kind === "expired") return <StatePage title="نشست منقضی شده است" message="برای ادامه، ورود خود را دوباره از سامانه وب تأیید کنید." action={<a href="/">ورود دوباره</a>} />;
  if (state.kind === "unavailable") return <StatePage title="سرویس هویت موقتاً در دسترس نیست" message={state.message || "چند لحظه دیگر دوباره تلاش کنید."} action={<button type="button" onClick={() => window.location.reload()}>تلاش دوباره</button>} />;

  const readOnlyWorkshop = !value.catalogOnly && window.location.pathname === "/score-workshop"
    && !state.session.scopes.some((scope) => scope === "analytics:operate" || scope === "analytics:admin");
  if (readOnlyWorkshop) return <StatePage title="دسترسی عملیاتی لازم است" message="کارگاه امتیازدهی شامل عملیات مدیریتی است و برای حساب فقط‌خواندنی نمایش داده نمی‌شود." />;

  return <SessionContext.Provider value={{ ...value, push }}>
    <MarketPushBanner key={state.session.subject} accountId={state.session.subject} />
    {children}
  </SessionContext.Provider>;
}

