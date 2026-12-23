import { Agent } from "undici";
import { DivarAccount } from "../models/divarAccount.js";
import { beginDivarLogin, finishDivarLogin, fetchDivarContact } from "./divarPrivateContact.js";

function createBoundFetcher(ipAddress) {
  if (!ipAddress) return fetch;
  const dispatcher = new Agent({ connect: { localAddress: ipAddress } });
  return (url, options = {}) => fetch(url, { ...options, dispatcher });
}

export function normalizeDigits(str) {
  if (!str) return '';
  return str.toString()
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}

/**
 * Extract 4 to 8 digit OTP code from Divar SMS text
 */
export function extractDivarOtp(text) {
  if (!text) return null;
  const normalizedText = normalizeDigits(text);
  const patterns = [
    /(?:کد|code|ورود|تایید|دیوار)[\s:،\n]*([0-9]{4,8})/i,
    /([0-9]{4,8})[\s:،\n]*(?:کد|code|ورود|تایید|دیوار)/i,
    /\b([0-9]{6})\b/ // fallback: any 6-digit number
  ];
  for (const pattern of patterns) {
    const match = normalizedText.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Initiates Divar login for a SIM. Triggered via Admin Dashboard.
 */
export async function initiateAccountOnboarding(phone, assignedIp = null) {
  const cleanPhone = normalizeDigits(phone).trim();
  if (!/^09\d{9}$/.test(cleanPhone)) {
    throw new Error("INVALID_PHONE");
  }

  const fetcher = createBoundFetcher(assignedIp);
  console.log(`[DivarPool] Initiating login with Divar for ${cleanPhone}...`);

  // Calls open-initiate-page Page 0 and Page 1
  const session = await beginDivarLogin(cleanPhone, fetcher);

  const pendingAuth = {
    did: session.did,
    cdid: session.cdid,
    preAuthSessionId: session.preAuthSessionId,
    deviceId: session.deviceId,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 min expiry
  };

  await DivarAccount.findOneAndUpdate(
    { phone: cleanPhone },
    {
      phone: cleanPhone,
      assignedIp: assignedIp || null,
      status: "pending_verification",
      pendingAuth,
      updatedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  console.log(`[DivarPool] OTP request sent for ${cleanPhone}. Waiting for SMS...`);
  return { success: true, message: "OTP sent. Waiting for SMS forwarder webhook." };
}

/**
 * Called by SMS Forwarder Webhook or manual code submission
 */
export async function processIncomingSms(payload = {}) {
  const sender = payload.from || payload.sender || payload.source || '';
  const text = payload.text || payload.content || payload.msg || payload.message || payload.body || '';
  const recipientSim = payload.sim || payload.recipient || payload.slot || null;

  console.log(`[SMS-Webhook] Inbound SMS from "${sender}": "${text.replace(/\n/g, ' ')}"`);

  const otp = extractDivarOtp(text);
  if (!otp) {
    console.log('[SMS-Webhook] No Divar OTP found in text. Ignoring.');
    return { success: false, reason: 'NO_OTP_FOUND' };
  }

  console.log(`[SMS-Webhook] Extracted Divar OTP: ${otp}`);

  // Find account waiting for verification
  let query = { status: 'pending_verification' };
  if (recipientSim && recipientSim.startsWith('09')) {
    query.phone = recipientSim;
  }

  const account = await DivarAccount.findOne(query).sort({ updatedAt: -1 });
  if (!account || !account.pendingAuth) {
    console.warn('[SMS-Webhook] Received OTP, but no account is in pending_verification status.');
    return { success: false, reason: 'NO_PENDING_ACCOUNT' };
  }

  console.log(`[SMS-Webhook] Consuming OTP for ${account.phone}...`);

  try {
    const fetcher = createBoundFetcher(account.assignedIp);
    const sessionData = {
      did: account.pendingAuth.did,
      cdid: account.pendingAuth.cdid,
      preAuthSessionId: account.pendingAuth.preAuthSessionId,
      deviceId: account.pendingAuth.deviceId,
    };

    // Call Divar authenticate code consume endpoint
    const accessToken = await finishDivarLogin(sessionData, otp, fetcher);

    if (accessToken) {
      account.token = accessToken;
      account.status = 'active';
      account.lastVerifiedAt = new Date();
      account.pendingAuth = undefined;
      await account.save();

      console.log(`[SMS-Webhook] ✅ Successfully verified and activated account: ${account.phone}`);
      return { success: true, phone: account.phone };
    } else {
      throw new Error('Divar did not return access token');
    }
  } catch (err) {
    console.error(`[SMS-Webhook] Error finishing Divar login for ${account.phone}:`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Manually verify with OTP code from UI
 */
export async function manualVerifyOtp(phone, otp) {
  const cleanPhone = normalizeDigits(phone).trim();
  const cleanOtp = normalizeDigits(otp).trim();

  const account = await DivarAccount.findOne({ phone: cleanPhone, status: 'pending_verification' });
  if (!account || !account.pendingAuth) {
    throw new Error('NO_PENDING_SESSION');
  }

  const fetcher = createBoundFetcher(account.assignedIp);
  const sessionData = {
    did: account.pendingAuth.did,
    cdid: account.pendingAuth.cdid,
    preAuthSessionId: account.pendingAuth.preAuthSessionId,
    deviceId: account.pendingAuth.deviceId,
  };

  const accessToken = await finishDivarLogin(sessionData, cleanOtp, fetcher);
  account.token = accessToken;
  account.status = 'active';
  account.lastVerifiedAt = new Date();
  account.pendingAuth = undefined;
  await account.save();

  return { success: true, phone: account.phone };
}

/**
 * Selects an available healthy account from the pool.
 */
export async function acquireHealthyAccount() {
  const now = new Date();
  const accounts = await DivarAccount.find({
    status: "active",
    token: { $ne: null },
    $or: [{ cooldownUntil: null }, { cooldownUntil: { $lte: now } }],
  }).sort({ lastUsedAt: 1 });

  for (const acc of accounts) {
    if ((acc.dailyLookups || 0) < (acc.dailyLimit || 20)) {
      return acc;
    }
  }
  return null;
}

/**
 * Executes a contact lookup through the pool.
 */
export async function lookupContactWithPool(listingToken) {
  const account = await acquireHealthyAccount();
  if (!account) {
    return { error: "POOL_EXHAUSTED", message: "All accounts have reached their daily limit." };
  }
  const fetcher = createBoundFetcher(account.assignedIp);
  try {
    const phone = await fetchDivarContact(listingToken, account.token, fetcher);
    account.dailyLookups = (account.dailyLookups || 0) + 1;
    account.totalLookups = (account.totalLookups || 0) + 1;
    account.lastUsedAt = new Date();
    if (account.dailyLookups >= (account.dailyLimit || 20)) {
      const tomorrow = new Date();
      tomorrow.setUTCHours(24, 0, 0, 0);
      account.cooldownUntil = tomorrow;
    }
    await account.save();
    return { phone };
  } catch (err) {
    if (err.message === "DIVAR_ACCESS_BLOCKED" || err.message === "DIVAR_CAPTCHA_REQUIRED") {
      account.cooldownUntil = new Date(Date.now() + 4 * 60 * 60 * 1000);
      account.status = "quarantined";
      await account.save();
    } else if (err.message === "DIVAR_TOKEN_INVALID" || err.message === "INVALID_LOGIN_INPUT") {
      account.status = "expired";
      await account.save();
    }
    throw err;
  }
}