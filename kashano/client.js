// backend/kashano/client.js
const axios = require('axios');
const https = require('https');
const config = require('./config');

const { requestTimeoutMs, maxRetries, retryBaseDelayMs } = config.crawler;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED',
  'EAI_AGAIN', 'ENOTFOUND', 'EPIPE', 'ERR_NETWORK', 'ERR_BAD_RESPONSE',
]);

function isRetryable(error) {
  if (error.response) {
    const s = error.response.status;
    return s === 429 || s >= 500;          // Never retry 400/401/403/404
  }
  return RETRYABLE_NETWORK_CODES.has(error.code) || /timeout/i.test(error.message);
}

function getBackoffMs(attempt, error) {
  // Honor Retry-After header on 429 if present
  const retryAfter = Number(error.response?.headers?.['retry-after']);
  if (retryAfter > 0) return retryAfter * 1000;

  const exp = retryBaseDelayMs * 2 ** (attempt - 1);
  const jitter = Math.floor(Math.random() * 1000);
  return Math.min(exp + jitter, 30000);
}

const token = config.auth.token.startsWith('Bearer ')
  ? config.auth.token
  : `Bearer ${config.auth.token}`;

const kashanoClient = axios.create({
  baseURL: config.api.baseUrl,
  timeout: requestTimeoutMs,
  // Reuse TCP/TLS connections instead of a new handshake every request
  httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 4 }),
  headers: {
    ...config.headers,
    authorization: token,
    devid: config.auth.devId,
  },
});

// Fresh rnd/rndd on every attempt (including retries)
kashanoClient.interceptors.request.use((req) => {
  const now = Date.now();
  req.params = { ...req.params, rnd: now, rndd: now };
  return req;
});

kashanoClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const req = error.config;
    const status = error.response?.status;
    const label = `${req?.method?.toUpperCase()} ${req?.url}`;

    if (status === 401) {
      console.error('[Kashano Client] 401 Unauthorized: token expired or invalid.');
      return Promise.reject(error);
    }
    if (status === 403) {
      console.error('[Kashano Client] 403 Forbidden: device ID / mobile profile rejected.');
      return Promise.reject(error);
    }

    if (req && isRetryable(error)) {
      req.__retryCount = (req.__retryCount || 0) + 1;

      if (req.__retryCount <= maxRetries) {
        const wait = getBackoffMs(req.__retryCount, error);
        console.warn(
          `[Kashano Client] ${label} failed (${status || error.code || error.message}). ` +
          `Retry ${req.__retryCount}/${maxRetries} in ${(wait / 1000).toFixed(1)}s...`
        );
        await sleep(wait);
        return kashanoClient(req);
      }
      console.error(`[Kashano Client] ${label} failed after ${maxRetries} retries.`);
    } else {
      console.error(`[Kashano Client] ${label} failed: ${status || error.code || error.message}`);
    }

    return Promise.reject(error);
  }
);

module.exports = kashanoClient;