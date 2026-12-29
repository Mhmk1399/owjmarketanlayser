import http from "node:http";
import { spawnSync } from "node:child_process";
import { userInfo } from "node:os";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { StructuredLogger } from "../src/logging/logger.js";
import { ResourceMonitor } from "../src/monitoring/resourceMonitor.js";
import { createClient, diagnostics, FeedError } from "./client.js";
import { settings } from "./config.js";
import { Worker } from "./engine.js";
import { stagingStore } from "./models/KashanoLead.js";
import { service, leadId, resolveAreas } from "./services/kashanoService.js";
import { inFeed } from "./feed.js";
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
  let status = "starting";
  const worker = new Worker(db, config, {
    signal: stop.signal, logger, onProgress: () => { progress = Date.now(); },
  });
  const health = http.createServer((req, res) => {
    const alive = Date.now() - progress < 120000;
    const ready = alive && mongoose.connection.readyState === 1 && status === "complete";
    const code = req.url === "/health" ? (alive ? 200 : 503) : req.url === "/ready" ? (ready ? 200 : 503) : 404;
    res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ status, alive, ready }));
  });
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
        status = result.status;
        const level = ["complete", "stopped"].includes(status) ? "info" : status === "partial" ? "warn" : "error";
        logger[level]("kashano.cycle", "Kashano cycle finished", result);
        lastRun = result;
      } else {
        const feed = result.feed;
        status = feed.status ?? "starting";
        lastRun = feed;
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
  if (!["preview", "once", "status", "start", "detail", "coverage"].includes(mode)) throw new Error("invalid-command");
  if (process.env.NODE_ENV !== "production") {
    dotenv.config({ path: fileURLToPath(new URL(".env", import.meta.url)), quiet: true });
    dotenv.config({ path: fileURLToPath(new URL(".env.private", import.meta.url)), quiet: true });
    dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
    // The local Owj replica set is reachable only from its Compose network.
    // Never use a second Mongo address when this checkout targets that stack.
    if (process.env.KASHANO_OWJ_COMPOSE === "true" && mode !== "preview") {
      const cwd = fileURLToPath(new URL("../../owjamlak/", import.meta.url));
      const args = ["compose", "-p", "owj-sprint2-integration", "--env-file", ".env",
        "-f", "integration/compose.yaml", "-f", "integration/dev.compose.yaml"];
      const foreground = process.argv[3] === "--foreground";
      const command = mode === "start" ? ["up", ...(foreground ? [] : ["-d"]), "--no-deps", "analytics-kashano"]
        : ["run", "--rm", "--no-deps", ...(!process.stdout.isTTY ? ["-T"] : []),
            "analytics-kashano", "node", "kashano/index.js", ...process.argv.slice(2)];
      // Match the local stack's dev.sh. Do not let exported application
      // secrets or database settings override the sibling stack's .env.
      const { PATH, HOME, DOCKER_CONFIG } = process.env;
      const result = spawnSync("docker", [...args, ...command], {
        cwd, stdio: "inherit", env: { PATH, HOME, DOCKER_CONFIG },
      });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
      return;
    }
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
  if (mode === "preview") return preview(config);
  await mongoose.connect(config.mongoUri, {
    dbName: config.database, autoCreate: false, autoIndex: false, maxPoolSize: 4,
    serverSelectionTimeoutMS: 10000, socketTimeoutMS: 30000, waitQueueTimeoutMS: 10000,
  });
  const db = stagingStore(mongoose.connection, logger, config.privateStore);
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
