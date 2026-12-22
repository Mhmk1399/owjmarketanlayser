// Push only. Do not cache HTML, session credentials, API responses or customer data.
const app = "analytics";
const home = "/catalog";
const icon = "/assets/owj-market-v1/app-192.png";
const storeName = "owj-device-" + app + "-v1";
const accountPath = "/__owj_push_account";
const allowedPath = pathname => pathname === "/catalog" || /^\/listing\/[a-z\d_-]{1,200}$/i.test(pathname);

function destination(path) {
  try {
    const url = new URL(path || home, self.location.origin);
    if (url.origin === self.location.origin && !url.username && !url.password && allowedPath(url.pathname)) return url;
  } catch { /* use the app inbox */ }
  return new URL(home, self.location.origin);
}

async function currentAccount() {
  try {
    const saved = await (await caches.open(storeName)).match(accountPath);
    return saved ? await saved.text() : null;
  } catch { return null; }
}

async function badge(count) {
  try {
    if (count === 0) await self.navigator.clearAppBadge?.();
    else if (Number.isSafeInteger(count) && count > 0) await self.navigator.setAppBadge?.(count);
    else await self.navigator.setAppBadge?.();
  } catch { /* Optional OS integration. */ }
}

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("message", event => {
  const data = event.data;
  if (data?.type === "OWJ_ACCOUNT") {
    event.waitUntil((async () => {
      const account = data.accountId || "signed-out";
      const before = await currentAccount();
      if (account === before) return;
      await (await caches.open(storeName)).put(accountPath, new Response(account));
      if (before || !data.accountId) {
        await badge(0);
        const old = await self.registration.getNotifications?.() || [];
        for (const notification of old) notification.close();
      }
    })());
  }
});

self.addEventListener("push", event => {
  let payload;
  try { payload = event.data?.json(); } catch { /* generic alert */ }
  event.waitUntil((async () => {
    const account = await currentAccount();
    if (account === "signed-out" || (payload?.app && payload.app !== app) ||
        (account && payload?.accountId && account !== payload.accountId)) return;
    const verified = !!account && account === payload?.accountId;
    const title = verified && payload.title || "رصدخانه بازار اوج ملک";
    const body = verified && payload.body || "یک اعلان جدید دارید. برای مشاهده وارد برنامه شوید.";
    const url = destination(verified ? payload.url : home);
    const tag = payload?.tag || "owj-update";
    const data = { accountId: payload?.accountId, url: url.pathname + url.search + url.hash };
    const displayed = self.registration.showNotification(title, {
      body, tag, data, icon, badge: icon, lang: "fa", dir: "rtl", renotify: true,
    });
    const mirror = async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const focused = windows.find(client => client.focused && client.visibilityState !== "hidden");
      focused?.postMessage({ type: "OWJ_FOREGROUND_PUSH", ...data, title, body, tag });
    };
    await Promise.all([displayed, mirror().catch(() => {}), payload?.test ? null : badge()]);
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(badge(0));
  event.waitUntil((async () => {
    const data = event.notification.data || {};
    const account = await currentAccount();
    if (account === "signed-out" || (account && data.accountId && account !== data.accountId)) return;
    const target = destination(data.url);
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const same = windows.find(client => client.url === target.href);
    if (same) {
      try { await same.focus(); return; } catch { /* tab closed */ }
    }
    const existing = windows.find(client => !client.focused && allowedPath(new URL(client.url).pathname));
    if (existing) {
      try {
        const next = await existing.navigate(target.href);
        if (next) { await next.focus(); return; }
      } catch { /* window is no longer available */ }
    }
    await self.clients.openWindow(target.href);
  })());
});
