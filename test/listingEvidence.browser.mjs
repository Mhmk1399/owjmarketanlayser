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
async function assertInternalListingView(page) {
  assert.doesNotMatch(await page.locator("body").innerText(), /دیوار|ديوار|divar|کاشانو|kashano/i);
  assert.equal(await page.locator('a[href*="divar.ir" i], a[href*="kashano" i], [aria-label*="دیوار"], [title*="دیوار"], .file-source').count(), 0);
}

let browser;
try {
  browser = await chromium.launch({ headless: true, timeout: 20_000 });
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const now = new Date().toISOString();
    const listing = { token: "sample", url: "https://divar.ir/v/sample", title: "فایل نمونه | دیوار", description: "فایل نوساز https://divar.ir/v/sample", neighborhood: "ونک", lifecycle: { status: "active", detailFetchedAt: now }, property: { area: 80, rooms: 2 }, pricing: { price: 100 }, amenities: {}, images: [], quality: { outcome: "scoring-ready" }, listingEvidence: { availability: "needs-review", lastDetailCheckAt: now, lastObservedChangeAt: null, lastSeenAt: now, run: { completeness: "partial", failedDetails: 1 }, score: { status: "stale", recommendation: 78, confidence: 55, generatedAt: now } } };
    const rental = { ...listing, token: "rental", neighborhood: "پیروزی", title: "آپارتمان اجاره‌ای با امکانات کامل و دسترسی مناسب به حمل‌ونقل عمومی در محله پیروزی | کاشانو", pricing: { deposit: 800000000, rent: 20000000 }, description: "توضیحات ملک ".repeat(20) };
    let admin = false;
    let divarStatus = width === 320 ? "unavailable" : "disconnected";
    await page.context().route("**/*", (route) => {
      const url = new URL(route.request().url());
      const reply = (value) => route.fulfill({ json: value });
      if (url.origin !== base) return route.abort();
      if (url.pathname === "/divar/v1/private-contact") {
        if (route.request().method() === "DELETE") divarStatus = "disconnected";
        return reply({ status: divarStatus, expiresAt: new Date(Date.now() + 60_000).toISOString() });
      }
      if (url.pathname === "/divar/v1/private-contact/login") {
        assert.deepEqual(route.request().postDataJSON(), { phone: "09120000000" });
        return reply({ status: "verification-required" });
      }
      if (url.pathname === "/divar/v1/private-contact/verify") {
        assert.deepEqual(route.request().postDataJSON(), { code: "123456" });
        divarStatus = "connected";
        return reply({ status: "connected", expiresAt: new Date(Date.now() + 60_000).toISOString() });
      }
      if (url.pathname === "/divar/v1/private-contact/contact") {
        assert.deepEqual(route.request().postDataJSON(), { listingToken: "sample" });
        return reply({ phone: "09120000000" });
      }
      if (url.pathname === "/auth/v1/analytics/session") return reply({ authenticated: true, subject: "1".repeat(24), scopes: admin ? ["analytics:read", "analytics:admin"] : ["analytics:read"] });
      if (url.pathname === "/api/catalog") {
        const rows = url.searchParams.get("region") === "14" ? [rental] : [listing, rental];
        return reply({ total: rows.length, listings: rows.map(row => ({
          ...row, source: { provider: row === listing ? "divar" : "kashano" },
        })) });
      }
      if (url.pathname === "/api/catalog/districts") return reply({ total: 2, regions: [{ region: 3, count: 1 }, { region: 14, count: 1 }] });
      if (url.pathname === "/api/catalog/sample") return reply({ ...listing, source: { provider: "divar" } });
      if (url.pathname === "/api/catalog/sample/matches") return reply({
        matches: [{ id: "2".repeat(24), name: "خریدار نمونه", score: 80, evidencePercent: 90, reasons: ["بودجه", "پارکینگ"] }],
        truncated: false,
      });
      if (url.pathname === "/listing-assignments/summary") return reply({
        listings: route.request().postDataJSON().tokens.map(token => ({ token, assignedToMe: false, assignees: [] })),
      });
      if (url.pathname === "/api/catalog/facets") return reply({ districts: [], categories: [] });
      if (url.pathname === "/scoring-scenarios") return reply({ scenarios: [] });
      if (url.pathname === "/ai/voice/status") return reply({ enabled: false });
      if (url.pathname === "/listings/sample/scenario-scores") return reply({ scores: [] });
      if (url.pathname === "/score-details/sample") return route.fulfill({ status: 404, json: {} });
      return route.continue();
    });
    await page.goto(`${base}/catalog?minArea=60`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    const cards = page.locator(".market-file");
    await cards.nth(1).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const heights = await cards.evaluateAll(items => items.map(item => item.offsetHeight));
    assert.equal(heights[0], heights[1], `card heights at ${width}`);
    assert.ok(heights[0] < 400, `collapsed height at ${width}`);
    assert.ok(await page.getByText("تحلیل قدیمی").count());
    await cards.first().locator("summary").click();
    await cards.first().getByText("آخرین بررسی جزئیات", { exact: true }).waitFor({ timeout: 5000 });
    assert.equal(await cards.nth(1).evaluate(item => item.offsetHeight), heights[1]);
    assert.ok(await page.getByText(/ناقص/).count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `catalog overflow at ${width}`);
    await assertInternalListingView(page);
    await page.getByRole("button", { name: "نمایش روی نقشه" }).click();
    const map = page.locator("#catalog-district-map");
    const district = map.locator('[data-region="14"]');
    await map.locator(".district-map__list").getByRole("button", { name: "منطقه ۱۴، ۱ آگهی" }).waitFor();
    assert.equal(await map.locator("[data-region]").count(), 22);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `map overflow at ${width}`);
    const selected = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/catalog" && url.searchParams.get("region") === "14";
    });
    if (width === 320) await map.locator(".district-map__list").getByRole("button", { name: "منطقه ۱۴، ۱ آگهی" }).click();
    else if (width === 390) await district.press("Enter");
    else await district.locator("path").click();
    const params = new URL((await selected).url()).searchParams;
    assert.equal(params.get("status"), "active");
    assert.equal(params.get("minArea"), "60");
    assert.equal(params.get("offset"), "0");
    await cards.first().getByText(/آپارتمان اجاره‌ای/).waitFor();
    assert.equal(await cards.count(), 1);
    assert.equal(await district.getAttribute("aria-pressed"), "true");
    assert.equal(new URL(page.url()).searchParams.get("map"), "1");
    assert.equal(new URL(page.url()).searchParams.get("region"), "14");
    await page.reload({ waitUntil: "domcontentloaded" });
    await map.locator('[data-region="14"][aria-pressed="true"]').waitFor();
    await map.getByRole("button", { name: "همهٔ مناطق" }).click();
    await cards.nth(1).waitFor();
    assert.equal(new URL(page.url()).searchParams.has("region"), false);
    await assertInternalListingView(page);
    await page.goto(`${base}/listing/sample`, { waitUntil: "domcontentloaded" });
    await page.getByText("فایل نمونه").first().waitFor({ timeout: 20_000 });
    assert.ok(await page.getByText("آخرین تغییر مشاهده‌شده").count());
    const divar = page.getByRole("region", { name: "اطلاعات تماس آگهی‌دهنده" });
    const price = page.locator(".saved-detail-price");
    await assertInternalListingView(page);
    const matches = page.getByRole("region", { name: "خریداران من برای این ملک" });
    await matches.getByText("خریدار نمونه").waitFor();
    assert.equal(await page.locator('a[href="#owj-matches"]').count(), 1);
    assert.ok(await matches.getByText("۸۰٪").count());
    assert.ok(await matches.getByText("۹۰٪").count());
    assert.ok(await matches.evaluate(panel => !panel.nextElementSibling && panel.scrollWidth <= panel.clientWidth + 1));
    assert.equal(await page.locator('a[href="/data-quality"],a[href="/catalog?tab=numbers"],a[href^="/explore"],a[href="/buyer-matching"]').count(), 0);
    assert.equal(await divar.count(), 0);
    assert.equal(await price.getByRole("link").count(), 0);
    if (width <= 390) {
      const titleBox = await page.locator(".saved-detail-hero h1").boundingBox();
      assert.ok(titleBox.width >= width * 0.7, `narrow title at ${width}`);
      assert.ok((await price.boundingBox()).y >= titleBox.y + titleBox.height, `price overlaps title at ${width}`);
    }
    if (width === 1280) {
      for (const legacy of ["/data-quality", "/catalog?tab=numbers", "/kashano", "/buyer-matching", "/explore/tehran"]) {
        await page.goto(base + legacy, { waitUntil: "domcontentloaded" });
        await cards.first().waitFor();
        const target = new URL(page.url());
        assert.equal(target.pathname, "/catalog");
        assert.equal(target.searchParams.has("tab"), false);
        assert.equal(target.searchParams.has("map"), legacy.startsWith("/explore"));
        await assertInternalListingView(page);
      }
    }
    admin = true;
    await page.goto(`${base}/catalog`, { waitUntil: "domcontentloaded" });
    await cards.first().getByText(/منبع: دیوار/).waitFor();
    await cards.nth(1).getByText(/منبع: کاشانو/).waitFor();
    assert.ok(await page.locator('a[href="/data-quality"]').count());
    assert.ok(await page.locator('a[href="/catalog?tab=numbers"]').count());
    assert.equal(await page.locator('a[href^="/explore"],a[href="/buyer-matching"]').count(), 0);
    await page.goto(`${base}/listing/sample`, { waitUntil: "domcontentloaded" });
    await divar.getByRole("heading", { name: "اطلاعات تماس آگهی‌دهنده" }).waitFor();
    if (width === 320) {
      await divar.getByText("نمایش شماره تماس در این سامانه فعال نیست.").waitFor();
      assert.equal(await divar.getByRole("button").count(), 0);
    } else if (width === 390) {
      await divar.getByRole("button", { name: "اتصال حساب" }).click();
      await divar.getByText(/با تأیید کد/).waitFor();
      await divar.getByLabel("شماره موبایل").fill("09120000000");
      await divar.getByRole("button", { name: "ارسال کد تایید" }).click();
      await divar.getByText(/با تأیید کد/).waitFor();
      await divar.getByLabel("کد تایید").fill("123456");
      await divar.getByRole("button", { name: "تایید و اتصال" }).click();
      await divar.getByText("حساب متصل است.").waitFor();
      await divar.getByRole("button", { name: "مشاهده شماره تماس" }).click();
      assert.equal(await divar.getByRole("link", { name: "۰۹۱۲۰۰۰۰۰۰۰" }).getAttribute("href"), "tel:09120000000");
    } else {
      await divar.getByRole("button", { name: "اتصال حساب" }).click();
      await divar.getByText(/با تأیید کد/).waitFor();
      await divar.getByLabel("شماره موبایل").fill("09120000000");
      await divar.getByRole("button", { name: "ارسال کد تایید" }).click();
      await divar.getByText(/با تأیید کد/).waitFor();
      await divar.getByLabel("کد تایید").fill("123456");
      await divar.getByRole("button", { name: "تایید و اتصال" }).click();
      await divar.getByText("حساب متصل است.").waitFor();
      await divar.getByRole("button", { name: "قطع اتصال" }).click();
      await divar.getByText("برای مشاهده شماره تماس، حساب خود را متصل کنید.").waitFor();
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `detail overflow at ${width}`);
    await page.close();
  }
  console.log("Browser checks passed for catalog, district filtering, role-based source visibility, listing detail and mock admin contact flow at 320px, 390px and 1280px.");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
