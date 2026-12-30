import { kashanoCheckpoint } from "../src/api/kashanoStatus.js";

const progressLimitMs = 120_000;

// A loop may still be awake while a shared lease is lost, the provider has
// paused the feed or discovery has stopped. Inspect the durable checkpoint.
export async function workerHealth(connection, config, lastProgress, now = Date.now()) {
  const requests = config.pages + config.details + 2; // subscription and area directory
  const cycleMs = config.pollMs + requests * Math.ceil(60_000 / config.requestsPerMinute);
  const staleAfterSeconds = Math.max(900, Math.ceil(2 * cycleMs / 1000));
  const alive = now - lastProgress < progressLimitMs;
  const result = { status: "unknown", alive, healthy: false, ready: false, staleAfterSeconds };
  if (!alive) return { ...result, reason: "no-progress" };
  if (connection.readyState !== 1) return { ...result, reason: "database" };

  let checkpoint;
  try {
    checkpoint = await kashanoCheckpoint(connection.db, new Date(now));
  } catch {
    return { ...result, reason: "database" };
  }
  const { status, lastPollAgeSeconds, nextPollAt, heartbeatAt } = checkpoint;
  Object.assign(result, { status, lastPollAgeSeconds });
  if (!["running", "complete", "partial"].includes(status)) return { ...result, reason: status };
  if (status === "running" && (!heartbeatAt || now - Date.parse(heartbeatAt) >= progressLimitMs)) {
    return { ...result, reason: "stalled" };
  }
  if (status !== "running" && (!nextPollAt || now - Date.parse(nextPollAt) >= progressLimitMs)) {
    return { ...result, reason: "overdue" };
  }
  if (lastPollAgeSeconds === null || lastPollAgeSeconds >= staleAfterSeconds) {
    return { ...result, reason: lastPollAgeSeconds === null ? "no-poll" : "stale" };
  }
  if (status === "partial" && checkpoint.failedDetails > 0 && checkpoint.captured === 0) {
    return { ...result, reason: "details-failed" };
  }
  return { ...result, healthy: true, ready: status === "complete", reason: status };
}

export function healthHandler(connection, config, lastProgress) {
  return async (req, res) => {
    const headers = { "content-type": "application/json", "cache-control": "no-store" };
    if (req.method !== "GET" || !["/health", "/ready"].includes(req.url)) {
      res.writeHead(404, headers).end("{}");
      return;
    }
    const result = await workerHealth(connection, config, lastProgress());
    const ok = req.url === "/ready" ? result.ready : result.healthy;
    res.writeHead(ok ? 200 : 503, headers).end(JSON.stringify(result));
  };
}
