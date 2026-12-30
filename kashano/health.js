import { pathToFileURL } from "node:url";
import { localCompose, useLocalCompose } from "./commands.js";

const reasons = new Set(["unknown", "running", "complete", "partial", "stalled", "stopped",
  "blocked", "failed", "database", "no-progress", "overdue", "no-poll", "stale", "details-failed"]);

export async function probe(port = 4570, fetchImpl = fetch) {
  const number = Number(port);
  if (!Number.isInteger(number) || number < 1024 || number > 65535) {
    return { healthy: false, reason: "invalid-port" };
  }
  try {
    const response = await fetchImpl(`http://127.0.0.1:${number}/health`, {
      redirect: "error", signal: AbortSignal.timeout(3_500),
    });
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 2048) throw new Error();
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const { reason, lastPollAgeSeconds, staleAfterSeconds } = data;
    if (!reasons.has(reason)) throw new Error();
    const healthy = response.status === 200 && data.healthy === true && data.alive === true &&
      ["running", "complete", "partial"].includes(reason) &&
      Number.isSafeInteger(lastPollAgeSeconds) && lastPollAgeSeconds >= 0 &&
      Number.isSafeInteger(staleAfterSeconds) && lastPollAgeSeconds < staleAfterSeconds;
    // Docker retains probe output. Only return known codes and numbers.
    return { healthy, reason, ready: healthy && data.ready === true,
      lastPollAgeSeconds: Number.isSafeInteger(lastPollAgeSeconds) ? lastPollAgeSeconds : null,
      staleAfterSeconds: Number.isSafeInteger(staleAfterSeconds) ? staleAfterSeconds : null };
  } catch {
    return { healthy: false, reason: "unavailable" };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (useLocalCompose()) {
    localCompose(["exec", "-T", "analytics-kashano", "node", "kashano/health.js"], 10_000);
  } else {
    const result = await probe(process.env.KASHANO_HEALTH_PORT);
    console.log(JSON.stringify(result));
    process.exitCode = result.healthy ? 0 : 1;
  }
}
