// backend/kashano/config.js
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

module.exports = {
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/divar_crawler',
  
  auth: {
    token: process.env.KASHANO_AUTH_TOKEN || '', // Bearer JWT token
    devId: process.env.KASHANO_DEV_ID || '',       // Mobile Device UUID
  },

  api: {
    baseUrl: 'https://www.kashano.ir/api',
    endpoints: {
      leads: '/leads',
      leadDetail: (id) => `/leads/${id}`,
      filingStatus: '/users/me/services/filing/last',
    },
  },

  // Mandatory mobile/small-screen emulation headers
  headers: {
    'accept': 'application/json, text/plain, */*',
    'accept-language': 'en-US,en;q=0.9,fa;q=0.8',
    'priority': 'u=1, i',
    'referer': 'https://www.kashano.ir/leads/?kashano=1',
    'sec-ch-ua': '"Chromium";v="159", "Not/A)Brand";v="8"',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '"iOS"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  },

    crawler: {
    defaultBatchSize: 50,
    maxPagesPerRun: 10,
    minDelayMs: 1200,
    maxDelayMs: 2800,

    requestTimeoutMs: 30000,          // 30s per request (was 15s)
    maxRetries: 4,                    // Retries per request on timeout / 5xx / 429
    retryBaseDelayMs: 2000,           // Backoff: 2s, 4s, 8s, 16s (+ jitter)
    maxConsecutivePageFailures: 3,    // Stop list ingestion after N failed pages in a row
    maxDetailAttempts: 3,             // Give up hydrating a lead after N failed attempts
  }
};
