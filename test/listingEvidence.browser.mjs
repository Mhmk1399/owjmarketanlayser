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
    const listing = { token: "sample", title: "فایل نمونه", neighborhood: "ونک", lifecycle: { status: "active", detailFetchedAt: now }, property: { area: 80, rooms: 2 }, pricing: { price: 100 }, amenities: {}, images: [], quality: { outcome: "scoring-ready" }, listingEvidence: { availability: "needs-review", lastDetailCheckAt: now, lastObservedChangeAt: null, lastSeenAt: now, run: { completeness: "partial", failedDetails: 1 }, score: { status: "stale", recommendation: 78, confidence: 55, generatedAt: now } } };
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      const reply = (value) => route.fulfill({ json: value });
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
    await page.goto(`${base}/catalog`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    assert.ok(await page.getByText("تحلیل قدیمی").count());
    assert.ok(await page.getByText("آخرین بررسی جزئیات").count());
    assert.ok(await page.getByText(/ناقص/).count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `catalog overflow at ${width}`);
    await page.goto(`${base}/listing/sample`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    assert.ok(await page.getByText("آخرین تغییر مشاهده‌شده").count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `detail overflow at ${width}`);
    await page.close();
  }
  console.log("Browser checks passed: catalog and detail at 320px, 390px and 1280px.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
