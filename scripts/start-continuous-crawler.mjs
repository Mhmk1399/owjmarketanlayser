import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
// Environment values supplied by the launcher take precedence over .env. Small
// batches rotate through Tehran using the offset saved by the standard worker.
const defaults = {
  ANALYTICS_MAX_AREAS: "3",
  ANALYTICS_LISTINGS_PER_AREA: "5",
  ANALYTICS_MAX_LISTINGS: "15",
  ANALYTICS_MAX_REQUESTS_PER_RUN: "80",
  ANALYTICS_CRAWL_INTERVAL_MS: "300000",
  ANALYTICS_CRAWLER_LISTING_CACHE_LIMIT: "500",
};
for (const [key, value] of Object.entries(defaults)) process.env[key] ??= value;
dotenv.config({ quiet: true });
process.env.ANALYTICS_CRAWLER_CONTROL_HOST = "127.0.0.1";
process.env.ANALYTICS_CRAWLER_CONTROL_TOKEN ||= randomBytes(32).toString("hex");
process.env.ANALYTICS_AUTO_CRAWL = "true";
try {
  await import("../src/crawlerProcess.js");
} catch (error) {
  // Driver errors can include connection credentials. The Windows supervisor
  // retries startup, and the application logger records operational milestones.
  console.error("Crawler startup failed", error?.name || "Error");
  process.exit(1);
}
