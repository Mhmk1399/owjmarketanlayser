"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const optInKey = "owj.push.account.v1";
const workerPath = "/market-sw.js";
const api = "/analytics-push";

function limitation() {
  if (!window.isSecureContext) return "برای فعال‌کردن اعلان، برنامه را با اتصال امن HTTPS باز کنید.";
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (apple && !navigator.standalone && !window.matchMedia("(display-mode: standalone)").matches)
    return "در آیفون و آیپد از منوی اشتراک‌گذاری، «افزودن به صفحهٔ اصلی» را بزنید و برنامه را از آیکون آن باز کنید.";
  if (!navigator.serviceWorker || !window.PushManager || !window.Notification)
    return "مرورگر این دستگاه از اعلان وب پشتیبانی نمی‌کند.";
  if (Notification.permission === "denied") return "اعلان مسدود است. در تنظیمات مرورگر و دستگاه، اجازهٔ اعلان این برنامه را فعال کنید.";
  return "";
}

function keyBytes(key) {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function request(action, accountId, device = {}) {
  const result = await fetch(api, {
    method: "POST", cache: "no-store", credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, accountId, ...device }),
    keepalive: action === "unsubscribe",
    signal: window.AbortSignal?.timeout?.(14000),
  });
  const reply = await result.json().catch(() => ({}));
  if (!result.ok || reply.ok === false) throw new Error(result.status === 429
    ? "۳۰ ثانیه بعد دوباره امتحان کنید." : "ارتباط با سرویس اعلان برقرار نشد. دوباره تلاش کنید.");
  return reply;
}

function rememberAccount(registration, accountId) {
  registration?.active?.postMessage({ type: "OWJ_ACCOUNT", accountId });
}

async function registrationReady() {
  // Register before the user clicks so mobile browsers can subscribe on the gesture.
  await navigator.serviceWorker.register(workerPath, { scope: "/", updateViaCache: "none" });
  let timeout;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("سرویس اعلان هنوز آماده نیست. دوباره تلاش کنید.")), 12000);
      }),
    ]);
  } finally { clearTimeout(timeout); }
}

async function removeDevice(registration, accountId) {
  rememberAccount(registration, null);
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  const server = request("unsubscribe", accountId, { endpoint: subscription.endpoint });
  const [local, remote] = await Promise.allSettled([subscription.unsubscribe(), server]);
  if ((local.status !== "fulfilled" || !local.value) && remote.status !== "fulfilled")
    throw new Error("لغو اشتراک تأیید نشد. اتصال را بررسی و دوباره امتحان کنید.");
}

export async function disconnectPush() {
  try {
    const accountId = localStorage.getItem(optInKey);
    localStorage.setItem(optInKey, "off");
    if (!navigator.serviceWorker) return;
    navigator.serviceWorker.controller?.postMessage({ type: "OWJ_ACCOUNT", accountId: null });
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (registration) await removeDevice(registration, accountId && accountId !== "off" ? accountId : undefined);
  } catch { /* Signing out must also work offline. */ }
}

export function useDevicePush(accountId) {
  const [state, setState] = useState({ status: "checking", message: "" });
  const device = useRef(null);
  const busy = useRef(false);
  const last = useRef(0);
  const active = useRef(null);
  const run = useCallback(async (action = "check") => {
    if (!accountId || busy.current) return;
    const update = (status, message = "") => {
      if (active.current === accountId) setState({ status, message });
    };
    busy.current = true;
    try {
      if (action === "disable") {
        update("busy");
        await removeDevice(device.current?.registration, accountId);
        localStorage.setItem(optInKey, "off");
        update("ready", "اعلان این دستگاه خاموش شد.");
        return;
      }
      const reason = limitation();
      if (reason) { update("blocked", reason); return; }
      if (action === "check") {
        last.current = Date.now();
        const settings = await request("settings", accountId);
        if (!settings.configured || !settings.publicKey || settings.accountId !== accountId) {
          update("blocked", "سرویس اعلان برای این حساب روی سرور آماده نیست.");
          return;
        }
        const registration = await registrationReady();
        if (active.current !== accountId) return;
        device.current = { registration, key: keyBytes(settings.publicKey) };
        const previous = localStorage.getItem(optInKey);
        if (previous === "off") { update("ready"); return; }
        if (previous && previous !== accountId) {
          await disconnectPush();
          update("ready");
          return;
        }
        if (Notification.permission !== "granted" || (!previous && !(await registration.pushManager.getSubscription()))) {
          update("ready");
          return;
        }
      } else {
        update("busy");
      }
      const { registration, key } = device.current;
      if (action === "test") {
        const subscription = await registration.pushManager.getSubscription();
        if (!subscription) { update("ready"); return; }
        await request("test", accountId, { endpoint: subscription.endpoint });
        update("enabled", "درخواست آزمایشی پذیرفته شد. اعلان دستگاه را بررسی کنید.");
        return;
      }
      if (action === "enable" && Notification.permission !== "granted") {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          update(permission === "denied" ? "blocked" : "ready", limitation() || "برای دریافت اعلان باید اجازه بدهید.");
          return;
        }
      }
      let subscription = await registration.pushManager.getSubscription();
      const old = subscription?.options?.applicationServerKey;
      if (subscription && ((old && String(new Uint8Array(old)) !== String(key)) ||
          (subscription.expirationTime && subscription.expirationTime <= Date.now()))) {
        await removeDevice(registration, accountId);
        subscription = null;
      }
      if (active.current !== accountId) return;
      subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      if (active.current !== accountId) return;
      rememberAccount(registration, accountId);
      await request("subscribe", accountId, subscription.toJSON());
      if (active.current !== accountId) return;
      localStorage.setItem(optInKey, accountId);
      update("enabled");
    } catch (error) {
      const text = error instanceof Error && /[آ-ی]/.test(error.message) ? error.message :
        "ارتباط با سرویس اعلان برقرار نشد. اتصال اینترنت و اجازهٔ اعلان را بررسی کنید.";
      update(action === "disable" ? "enabled" : "error", text);
    } finally { busy.current = false; }
  }, [accountId]);

  useEffect(() => {
    if (!accountId) return;
    active.current = accountId;
    const initial = setTimeout(() => void run(), 0);
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() - last.current > 60000) void run();
    };
    const online = () => void run();
    window.addEventListener("online", online);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const interval = setInterval(refresh, 6 * 60 * 60 * 1000);
    return () => {
      active.current = null;
      clearTimeout(initial);
      clearInterval(interval);
      window.removeEventListener("online", online);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [accountId, run]);
  return { ...state, run };
}
