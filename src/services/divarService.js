const https = require('node:https');
const axios = require('axios');

// Read available outbound IPs from .env
const OUTBOUND_IPS = (process.env.OUTBOUND_IPS || '')
  .split(',')
  .map((ip) => ip.trim())
  .filter(Boolean);

let ipIndex = 0;

/**
 * Creates an Axios instance bound to the next available VPS network interface IP.
 */
function getDivarClient() {
  let httpsAgent;

  if (OUTBOUND_IPS.length > 0) {
    const selectedIp = OUTBOUND_IPS[ipIndex % OUTBOUND_IPS.length];
    ipIndex = (ipIndex + 1) % OUTBOUND_IPS.length;

    httpsAgent = new https.Agent({
      localAddress: selectedIp,
      keepAlive: true,
      timeout: 10000,
    });
  }

  return axios.create({
    httpsAgent,
    timeout: 10000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Step 1: Send OTP to Divar user
 */
async function requestDivarOtp(phone) {
  const client = getDivarClient();
  try {
    const response = await client.post('https://api.divar.ir/v5/auth/authenticate', {
      phone,
    });
    return { status: 'verification-required', data: response.data };
  } catch (error) {
    return handleDivarError(error);
  }
}

/**
 * Step 2: Confirm OTP code and retrieve user token
 */
async function verifyDivarOtp(phone, code) {
  const client = getDivarClient();
  try {
    const response = await client.post('https://api.divar.ir/v5/auth/confirm', {
      phone,
      code,
    });

    const token = response.data?.token;
    if (!token) {
      return { status: 400, error: 'divar-login-rejected' };
    }

    // Divar tokens generally last 30 days
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    return {
      status: 'connected',
      token,
      expiresAt,
    };
  } catch (error) {
    return handleDivarError(error);
  }
}

/**
 * Step 3: Fetch phone number for a specific listing token
 */
async function fetchDivarContact(listingToken, userToken) {
  const client = getDivarClient();
  const authHeader = userToken.startsWith('Basic ') ? userToken : `Basic ${userToken}`;

  try {
    const response = await client.get(
      `https://api.divar.ir/v8/postcontact/web/contact_info/${listingToken}`,
      {
        headers: { Authorization: authHeader },
      }
    );

    const phone = extractPhoneFromWidgets(response.data);
    if (!phone) {
      return { status: 500, error: 'temporary-failure' };
    }

    return { phone };
  } catch (error) {
    return handleDivarError(error);
  }
}

/**
 * Extracts phone number string from Divar widget response layout
 */
function extractPhoneFromWidgets(data) {
  if (!data?.widget_list) return null;

  for (const widget of data.widget_list) {
    const payload = widget?.data?.action?.payload;
    if (payload?.phone_number) return payload.phone_number;
    if (payload?.phone) return payload.phone;
  }
  return null;
}

/**
 * Translates Divar API error responses to match DivarConnection.jsx contracts
 */
function handleDivarError(error) {
  const statusCode = error.response?.status || 500;
  const data = error.response?.data || {};

  if (statusCode === 429) {
    return { status: 429, error: 'rate-limited' };
  }
  if (statusCode === 401 || statusCode === 403) {
    return { status: 401, error: 'private-contact-not-connected' };
  }
  if (statusCode === 404) {
    return { status: 404, error: 'listing-not-found' };
  }

  // Divar specific error reasons
  if (data?.message?.includes('captcha') || data?.code === 'CAPTCHA_REQUIRED') {
    return { status: 400, error: 'divar-captcha-required' };
  }
  if (data?.message?.includes('blocked') || statusCode === 403) {
    return { status: 403, error: 'divar-access-blocked' };
  }
  if (data?.message?.includes('expired')) {
    return { status: 400, error: 'verification-expired' };
  }
  if (statusCode === 400) {
    return { status: 400, error: 'invalid-verification-code' };
  }

  return { status: statusCode, error: 'temporary-failure' };
}

module.exports = {
  requestDivarOtp,
  verifyDivarOtp,
  fetchDivarContact,
};