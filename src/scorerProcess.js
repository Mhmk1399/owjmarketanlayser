import mongoose from "mongoose";
import http from "node:http";
import { config } from "./config.js";
import { ServiceState } from "./models/crawlState.js";
import { ModelVersion } from "./models/scoringState.js";
import { ResourceMonitor } from "./monitoring/resourceMonitor.js";
import { createLogger } from "./runtime/createLogger.js";
import { LiveScoringService } from "./scoring/liveScoring.js";

process.chdir(config.serviceRoot);
if (!config.mongoUri) throw new Error("The split scorer process requires MONGODB_URI");
const logger = await createLogger("scorer");
const monitor = new ResourceMonitor({ logger, role: "scorer", intervalMs: config.resourceLogIntervalMs });
monitor.start();
await mongoose.connect(config.mongoUri, {
  dbName: config.mongoDbName, autoIndex: false, serverSelectionTimeoutMS: 30_000,
  maxPoolSize: 5, minPoolSize: 1,
});
const scoring = new LiveScoringService({
  config, store: null, logger, debounceMs: config.scoring.liveDebounceMs,
  onStatus: row => mongoose.connection.db.collection("scoring_activity").replaceOne(
    { _id: "latest" }, row, { upsert: true, maxTimeMS: 3000 }),
});
let lastObservedCrawlEnd = null;
let lastObservedKashano = 0;
let timer = null;
let stopping = false;
const healthServer = http.createServer((request, response) => {
  const body = JSON.stringify({ status: "ok", role: "scorer", running: Boolean(scoring.running) });
  response.writeHead(request.url === "/health" ? 200 : 404, {
    "content-type": "application/json", "content-length": Buffer.byteLength(body),
  });
  response.end(body);
});

async function checkForCompletedCrawl() {
  const [feed, state, activeModel] = await Promise.all([
    mongoose.connection.db.collection("kashano_state").findOne({ _id: "feed" }, { projection: { lastScoringChangeAt: 1 } }),
    ServiceState.findOne({ key: "crawler" }).select({ crawl: 1 }).lean(),
    ModelVersion.findOne({ kind: "batch-price", status: "active" }).select({ generatedAt: 1 }).lean(),
  ]);
  const crawl = state?.crawl;
  const endedAt = crawl?.endedAt ? new Date(crawl.endedAt).toISOString() : null;
  const changedAt = Number(feed?.lastScoringChangeAt || 0);
  const generatedAt = Number(activeModel?.generatedAt || 0);
  const completed = crawl?.status === "completed" && endedAt && endedAt !== lastObservedCrawlEnd;
  const refreshKashano = changedAt > lastObservedKashano && changedAt > generatedAt;
  if (completed) lastObservedCrawlEnd = endedAt;
  if (changedAt > lastObservedKashano) lastObservedKashano = changedAt;
  if (completed && Date.parse(endedAt) > generatedAt) {
    await scoring.run(`completed-crawl:${crawl.runId || endedAt}`);
  } else if (refreshKashano) {
    scoring.requestUpdate("kashano-listings-changed");
  } else if (scoring.lastFailureAt && Date.now() - scoring.lastFailureAt >= 300_000 &&
      !scoring.running && !scoring.timer && Math.max(changedAt, Date.parse(endedAt) || 0) > generatedAt) {
    scoring.requestUpdate("retry");
  }
}

async function poll() {
  if (stopping) return;
  try { await checkForCompletedCrawl(); }
  catch (error) { logger.error("scoring.poll.failure", "Could not check scoring freshness", { error: error.stack || error.message }); }
  timer = setTimeout(() => void poll(), 30_000);
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  if (timer) clearTimeout(timer);
  logger.warn("service.shutdown", "Scorer shutdown requested", { signal });
  await scoring.flush();
  await new Promise((resolve) => healthServer.close(resolve));
  monitor.stop();
  await mongoose.disconnect();
  await logger.flush();
}
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
logger.info("service.ready", "Scoring worker is ready", { pollIntervalMs: 30_000 });
healthServer.listen(config.scorerHealth.port, config.scorerHealth.host);
void poll();
