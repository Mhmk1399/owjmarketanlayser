import { Worker } from "node:worker_threads";

function runScoringWorker(paths) {
  return scoringResult(new Worker(new URL("./scoringWorker.js", import.meta.url), {
    workerData: { paths },
  }));
}

export function scoringResult(worker) {
  return new Promise((resolve, reject) => {
    let settled = false;
    worker.on("message", (message) => {
      // Node --watch can emit dependency notifications on the same port.
      if (message?.type !== "scoring.result" || settled) return;
      settled = true;
      if (message.ok) resolve(message);
      else reject(new Error(message?.error || "Scoring worker failed"));
    });
    worker.once("error", (error) => {
      settled = true;
      reject(error);
    });
    worker.once("exit", (code) => {
      if (!settled) reject(new Error(`Scoring worker exited without a result (code ${code})`));
    });
  });
}

export class LiveScoringService {
  constructor({ config, store, logger, debounceMs = 30_000, onStatus }) {
    this.config = config;
    this.store = store;
    this.onStatus = onStatus;
    this.logger = logger;
    this.debounceMs = debounceMs;
    this.minimumIntervalMs = config.scoring?.minimumIntervalMs || 900_000;
    this.lastCompletedAt = 0;
    this.timer = null;
    this.running = null;
    this.dirty = false;
    this.lastFailureAt = 0;
  }

  async record(status, reason, scoredCount) {
    try {
      await this.onStatus?.({ status, trigger: reason.split(":")[0], updatedAt: new Date(), scoredCount });
    } catch {
      this.logger.warn("scoring.status.failure", "Could not write scoring status");
    }
  }

  requestUpdate(reason = "listing-changed") {
    this.dirty = true;
    if (this.timer || this.running) return;
    const elapsed = Date.now() - this.lastCompletedAt;
    const delay = Math.max(this.debounceMs, this.minimumIntervalMs - elapsed);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run(reason);
    }, delay);
  }

  async run(reason = "live-update") {
    if (this.running) {
      this.dirty = true;
      return this.running;
    }
    this.dirty = false;
    this.running = (async () => {
      this.logger.info("scoring.live.start", "Refreshing live scoring snapshot", { reason });
      await this.record("running", reason);
      const result = await runScoringWorker({
        input: this.config.paths.listings,
        scoringReady: this.config.paths.scoringReady,
        scoredListings: this.config.paths.scoredListings,
        model: this.config.paths.scoringModel,
        report: this.config.paths.scoringReport,
      });
      this.logger.info("scoring.live.complete", "Live scoring snapshot refreshed", {
        reason,
        scoredCount: result.scoredCount ?? null,
      });
      this.lastCompletedAt = Date.now();
      this.lastFailureAt = 0;
      await this.record("completed", reason, result.scoredCount);
    })().catch(async (error) => {
      const insufficientSample = /At least \d+ cleaned listings are required/.test(error.message);
      this.lastFailureAt = Date.now();
      await this.record(insufficientSample ? "waiting" : "failed", reason);
      this.logger[insufficientSample ? "warn" : "error"](
        insufficientSample ? "scoring.live.waiting" : "scoring.live.failure",
        insufficientSample ? "Live scoring is waiting for its minimum sample" : "Live scoring refresh failed",
        {
        reason,
        error: error.stack || error.message,
        },
      );
    }).finally(() => {
      this.running = null;
      if (this.dirty) this.requestUpdate("changes-during-scoring");
    });
    return this.running;
  }

  async flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.dirty) await this.run("flush");
    if (this.running) await this.running;
  }
}
