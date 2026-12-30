import http from "node:http";
import { userInfo } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";
import { localCompose, useLocalCompose } from "./commands.js";
import { healthHandler } from "./workerHealth.js";
import { StructuredLogger } from "../src/logging/logger.js";
import { ResourceMonitor } from "../src/monitoring/resourceMonitor.js";
import { createClient, diagnostics, FeedError } from "./client.js";
import { settings } from "./config.js";
import { workerTokenStore } from "../src/kashano/tokenStore.js";
import { Worker } from "./engine.js";
import { stagingStore } from "./models/KashanoLead.js";
import { service, leadId, resolveAreas } from "./services/kashanoService.js";
import { inFeed } from "./feed.js";
import { prepareScores, scoreOptions } from "./prepareScores.js";
import { backfillCoverage } from "./backfillCoverage.js";
import { facts, mapDetail } from "./mapper.js";

const logger = new StructuredLogger({ processRole: "kashano" });
const mode = process.argv[2] || "start";
const stop = new AbortController();
const shutdown = () => stop.abort();
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

async function preview(config) {
  const api = service(createClient(config, { signal: stop.signal }));
  const activeDays = await api.checkFilingStatus();
  const areas = await resolveAreas(api, logger);
  const rows = await api.fetchLeadsList(0, config.batchSize);
  const matches = rows.filter(row => inFeed(row, areas));
  if (rows.length && !matches.length) throw new FeedError("no-matching-listings");
  const samples = [];
  for (const row of matches.slice(0, 2)) {
    const id = leadId(row);
    const detail = await api.fetchLeadDetail(id);
    const contact = detail.lead?.contact;
    const available = { hasContactName: Boolean(contact?.name), hasContactNumber: Boolean(contact?.tel1 || contact?.tel2),
      imageCount: Array.isArray(detail.images) ? detail.images.length : 0 };
    try {
      const job = { _id: id, facts: facts(row, config.currency, new Date(), areas) };
      if (!inFeed(detail, areas, job.facts)) throw new FeedError("outside-feed");
      const listing = mapDetail(job, detail, null, config, new Date(), areas);
      const { currency, ...amounts } = listing.pricing;
      samples.push({ category: listing.subcategory, area: listing.property.area,
        city: listing.city, neighborhood: listing.neighborhood, amounts, units: currency, ...available });
    } catch (error) {
      if (!(error instanceof FeedError)) throw error;
      samples.push({ mappingError: error.message, ...available });
    }
  }
  logger.info("kashano.preview", "Read-only preview completed", {
    activeDays, areaNames: areas.size, returned: rows.length, matched: matches.length, samples,
  });
}

async function start(db, config, targetId) {
  const monitor = new ResourceMonitor({ logger, role: "kashano" });
  let progress = Date.now();
  const worker = new Worker(db, config, {
    signal: stop.signal, logger, onProgress: () => { progress = Date.now(); },
  });
  const health = http.createServer(healthHandler(db.connection, config, () => progress));
  if (mode === "start") {
    await new Promise((resolve, reject) => {
      health.once("error", reject);
      health.listen(config.healthPort, "127.0.0.1", resolve);
    });
    monitor.start();
  }
  try {
    let lastRun;
    while (!stop.signal.aborted) {
      const result = await worker.cycle(targetId);
      progress = Date.now();
      if (result.status !== "waiting") {
        const { status } = result;
        const level = ["complete", "stopped"].includes(status) ? "info" : status === "partial" ? "warn" : "error";
        logger[level]("kashano.cycle", "Kashano cycle finished", result);
        lastRun = result;
      } else {
        lastRun = result.feed;
        if (await config.tokenStore.resume(lastRun)) continue;
      }
      if (mode === "once") {
        if (result.status === "waiting") logger.warn("kashano.waiting", "Lease or cooldown active", { nextPoll: lastRun.nextPoll, leaseUntil: lastRun.leaseUntil });
        if (result.status !== "complete") process.exitCode = 2;
        break;
      }
      const delay = result.status === "waiting" ? Math.max(+lastRun.nextPoll, +lastRun.leaseUntil) - Date.now() :
        +result.nextPoll - Date.now();
      await sleep(Math.min(30000, Math.max(1000, delay)), undefined, { signal: stop.signal });
    }
  } finally {
    monitor.stop();
    health.close();
  }
}

async function main() {
  if (!["preview", "once", "status", "start", "detail", "coverage", "prepare-scores"].includes(mode)) throw new Error("invalid-command");
  if (useLocalCompose()) {
    const foreground = process.argv[3] === "--foreground";
    const command = mode === "start" ? ["up", ...(foreground ? [] : ["-d"]), "--no-deps", "analytics-kashano"]
      : ["run", "--rm", "--no-deps", ...(!process.stdout.isTTY ? ["-T"] : []),
          "analytics-kashano", "node", "kashano/index.js", ...process.argv.slice(2)];
    return localCompose(command);
  }
  let config;
  try {
    config = settings(process.env, mode);
  } catch (error) {
    // No URI or credential values in diagnostics.
    logger.error("kashano.config", error.message.startsWith("Refusing") ? "Invalid Analytics database" : error.message);
    process.exitCode = 1;
    return;
  }
  if (mode === "preview" && !config.database) return preview(config);
  await mongoose.connect(config.mongoUri, {
    dbName: config.database, autoCreate: false, autoIndex: false, maxPoolSize: 4,
    serverSelectionTimeoutMS: 10000, socketTimeoutMS: 30000, waitQueueTimeoutMS: 10000,
  });
  if (mode === "preview") {
    config.tokenStore = workerTokenStore(mongoose.connection, config, { preview: true });
    return preview(config);
  }
  const db = stagingStore(mongoose.connection, logger, config.privateStore);
  if (mode === "prepare-scores") {
    const options = scoreOptions(process.argv.slice(3));
    const result = await prepareScores(db, { ...options, signal: stop.signal });
    logger.info("kashano.prepare-scores", "Kashano scoring preparation finished", result);
    return;
  }
  if (mode === "coverage") {
    logger.info("kashano.coverage", "Checked archived field availability", await backfillCoverage(db));
    return;
  }
  const input = process.argv[3];
  const parseId = value => leadId({ _id: value.replace(/^kashano_/, "") });
  if (mode === "detail") {
    if (!process.stdout.isTTY) throw new FeedError("private-detail-requires-terminal");
    if (!input) throw new FeedError("provide-lead-id-or-latest-flag");
    const id = input === "--latest" ? null : parseId(input);
    const record = await db.records.read(id, userInfo().username);
    process.stdout.write(JSON.stringify(record, null, 2) + "\n");
    return;
  }
  if (mode === "status") {
    logger.info("kashano.status", "Kashano listings and queue status", await db.status());
    return;
  }
  await db.init();
  config.tokenStore = workerTokenStore(mongoose.connection, config);
  await config.tokenStore.initialize();
  if (mode === "once" && input === "--pending") {
    config.pendingOnly = true;
    return start(db, config, null);
  }
  await start(db, config, mode === "once" && input ? parseId(input) : null);
}

try {
  await main();
} catch (error) {
  if (!stop.signal.aborted) {
    const reason = error instanceof FeedError || ["lease-lost", "replica-set-required", "price-unit-conflict", "invalid-command"].includes(error.message)
      ? error.message : error.name;
    logger.error("kashano.failed", "Kashano worker stopped", { reason, ...diagnostics(error) });
    process.exitCode = 1;
  }
} finally {
  await mongoose.disconnect();
  await logger.flush();
}
