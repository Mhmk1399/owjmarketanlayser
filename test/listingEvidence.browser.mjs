// Opt-in: build the dashboard, then run `node test/listingEvidence.browser.mjs`.
// Every API response below is synthetic and no existing service or database is used.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const root = path.resolve("public");
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const asset = url.pathname.startsWith("/assets/");
    const file = asset ? path.resolve(root, "." + url.pathname) : path.join(root, "index.html");
    if (!file.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
    const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : file.endsWith(".woff2") ? "font/woff2" : "text/html";
    res.writeHead(200, { "content-type": type }).end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true, timeout: 20_000 });
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const now = new Date().toISOString();
    const listing = { token: "sample", url: "https://divar.ir/v/sample", title: "فایل نمونه", neighborhood: "ونک", lifecycle: { status: "active", detailFetchedAt: now }, property: { area: 80, rooms: 2 }, pricing: { price: 100 }, amenities: {}, images: [], quality: { outcome: "scoring-ready" }, listingEvidence: { availability: "needs-review", lastDetailCheckAt: now, lastObservedChangeAt: null, lastSeenAt: now, run: { completeness: "partial", failedDetails: 1 }, score: { status: "stale", recommendation: 78, confidence: 55, generatedAt: now } } };
    let divarStatus = width === 320 ? "unavailable" : "disconnected";
    await page.context().route("**/*", (route) => {
      const url = new URL(route.request().url());
      const reply = (value) => route.fulfill({ json: value });
      if (url.origin === "https://oauth.divar.ir" && url.pathname === "/oauth2/auth") {
        if (width === 1280) divarStatus = "connected";
        return route.fulfill({ status: 303, headers: { location: `${base}/listing/sample?divar=${width === 1280 ? "connected" : "cancelled"}` } });
      }
      if (url.origin !== base) return route.abort();
      if (url.pathname === "/divar/v1/connection") {
        if (route.request().method() === "POST") {
          assert.deepEqual(route.request().postDataJSON(), { listingToken: "sample" });
          return reply({ authorizeUrl: "https://oauth.divar.ir/oauth2/auth?state=synthetic" });
        }
        if (route.request().method() === "DELETE") divarStatus = "disconnected";
        return reply({ status: divarStatus, expiresAt: new Date(Date.now() + 60_000).toISOString() });
      }
      if (url.pathname === "/auth/v1/analytics/session") return reply({ authenticated: true, scopes: ["analytics:read"] });
      if (url.pathname === "/listings") return reply({ total: 1, listings: [listing] });
      if (url.pathname === "/listings/sample") return reply(listing);
      if (url.pathname === "/listing-facets") return reply({ districts: [], categories: [] });
      if (url.pathname === "/scoring-scenarios") return reply({ scenarios: [] });
      if (url.pathname === "/ai/voice/status") return reply({ enabled: false });
      if (url.pathname === "/listings/sample/scenario-scores") return reply({ scores: [] });
      if (url.pathname === "/score-details/sample") return route.fulfill({ status: 404, json: {} });
      return route.continue();
    });
    if (width === 390) await page.addInitScript(() => { window.open = () => null; });
    await page.goto(`${base}/catalog`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    assert.ok(await page.getByText("تحلیل قدیمی").count());
    assert.ok(await page.getByText("آخرین بررسی جزئیات").count());
    assert.ok(await page.getByText(/ناقص/).count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `catalog overflow at ${width}`);
    await page.goto(`${base}/listing/sample`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    assert.ok(await page.getByText("آخرین تغییر مشاهده‌شده").count());
    const divar = page.getByRole("region", { name: "تماس در دیوار" });
    assert.equal(await divar.getByRole("link", { name: "باز کردن آگهی در دیوار" }).getAttribute("href"), listing.url);
    await divar.getByText(/نمایش شمارهٔ آگهی‌دهنده.*در دسترس نیست/).waitFor();
    if (width === 320) {
      await divar.getByText("اتصال حساب دیوار برای این سامانه فعال نیست.").waitFor();
      assert.equal(await divar.getByRole("button").count(), 0);
    } else if (width === 390) {
      await divar.getByRole("button", { name: "اتصال حساب دیوار" }).click();
      await divar.getByText(/اتصال حساب دیوار لغو شد/).waitFor();
      assert.equal(page.url(), `${base}/listing/sample`);
    } else {
      const opened = page.waitForEvent("popup", { timeout: 5000 });
      await divar.getByRole("button", { name: "اتصال حساب دیوار" }).click();
      const popup = await opened;
      await popup.waitForEvent("close", { timeout: 10000 });
      assert.equal(page.url(), `${base}/listing/sample`);
      await divar.getByText("حساب دیوار متصل است.").waitFor();
      await divar.getByRole("button", { name: "قطع اتصال" }).click();
      await divar.getByText("حساب دیوار متصل نیست.").waitFor();
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `detail overflow at ${width}`);
    await page.close();
  }
  console.log("Browser checks passed: catalog, listing detail and Divar fallback at 320px, 390px and 1280px, plus mocked cancellation and disconnect.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
