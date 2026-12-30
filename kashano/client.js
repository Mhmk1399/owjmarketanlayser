import { setTimeout as sleep } from "node:timers/promises";
import { feedReferer } from "./feed.js";
import { FeedError } from "../src/kashano/identity.js";
export { FeedError };

// Keep the request profile from the original authenticated Kashano client.
// The token and device ID must belong to the same authorized session.
const sessionHeaders = {
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  priority: "u=1, i",
  "sec-ch-ua": '"Chromium";v="159", "Not/A)Brand";v="8"',
  "sec-ch-ua-mobile": "?1",
  "sec-ch-ua-platform": '"Android"',
  "sec-fetch-dest": "empty",
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
  "user-agent": "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36",
};

export function diagnostics(error) {
  if (!(error instanceof FeedError)) return {};
  const { httpStatus, operation } = error;
  const hint = httpStatus === 401
    ? "Kashano rejected the session. Replace the token in Data Quality and check the worker's paired device ID."
    : httpStatus === 403
      ? "Kashano refused this request. Check account, device and filing access with the provider."
      : undefined;
  return { httpStatus, operation, hint };
}

function retryDelay(header) {
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 30 * 86400000) : 60000;
}

async function json(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body || []) {
    size += chunk.length;
    if (size > 2097152) throw new FeedError("response-too-large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new FeedError("invalid-json");
  }
}

// Serial requests only. Every attempt, including a retry, consumes a slot.
export function createClient(config, { fetchImpl = fetch, signal, wait = sleep, reserve } = {}) {
  let next = 0;
  let checkedRevision;
  const interval = Math.ceil(60000 / config.requestsPerMinute);
  const pause = ms => wait(ms, undefined, { signal });
  return async (path, params = {}) => {
    for (let attempt = 0; ; attempt++) {
      if (next > Date.now()) await pause(next - Date.now());
      signal?.throwIfAborted();
      if (reserve) await reserve(interval);
      next = Date.now() + interval;
      const url = new URL("https://www.kashano.ir/api" + path);
      const now = String(Date.now());
      const detail = path.startsWith("/leads/");
      const map = path === "/map/areas";
      const query = map ? params : detail ? { ...params, rndd: now } : { ...params, rnd: now, rndd: now };
      url.search = new URLSearchParams(query).toString().replaceAll("%2C", ",");
      // Check after waiting for the rate-limit slot, including on retries.
      // A replacement session needs a subscription check before fetching data.
      const session = config.tokenStore ? await config.tokenStore.current() : config;
      const subscription = path === "/users/me/services/filing/last";
      if (config.tokenStore && !subscription && checkedRevision !== session.revision) {
        throw new FeedError("token-changed", 1000);
      }
      signal?.throwIfAborted();
      const timeout = AbortSignal.timeout(config.timeoutMs);
      try {
        const response = await fetchImpl(url, {
          redirect: "error", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          headers: {
            ...sessionHeaders,
            "cache-control": "no-cache", pragma: "no-cache",
            authorization: "Bearer " + session.token, devid: config.device,
            referer: map || path === "/leads" ? feedReferer : "https://www.kashano.ir/leads/?kashano=1",
          },
        });
        if (response.ok) {
          const value = await json(response);
          if (subscription && config.tokenStore) {
            await config.tokenStore.report(session.revision, response.status);
            checkedRevision = session.revision;
          }
          return value;
        }
        await response.body?.cancel().catch(() => {});
        const status = response.status;
        if (status === 401 || status === 403) {
          await config.tokenStore?.report(session.revision, status);
          throw new FeedError("access-denied", 1800000, status);
        }
        if (status === 429 || (status === 503 && response.headers.has("retry-after"))) {
          throw new FeedError("cooldown", retryDelay(response.headers.get("retry-after")), status);
        }
        throw new FeedError(status >= 500 ? "upstream-unavailable" : "http-" + status, 0, status);
      } catch (error) {
        signal?.throwIfAborted();
        const failure = error instanceof FeedError ? error : new FeedError("network-error");
        failure.operation = map ? "areas" : path === "/leads" ? "list" : detail ? "detail" : "subscription";
        if (attempt >= 2 || !["network-error", "upstream-unavailable"].includes(failure.message)) throw failure;
        await pause(2000 * 2 ** attempt + Math.floor(Math.random() * 1000));
      }
    }
  };
}
