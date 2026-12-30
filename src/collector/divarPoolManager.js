import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { DivarAccount, DIVAR_DAILY_LIMIT } from "../models/divarAccount.js";
import { beginDivarLogin, finishDivarLogin, fetchDivarContact } from "./divarPrivateContact.js";

const timeZone = "Asia/Tehran";
const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone });
const maxTimeMS = 5000;
const fields = "phone status quotaDay dailyLookups totalLookups lastUsedAt lastVerifiedAt cooldownUntil pendingAuth.expiresAt -_id";
const phonePattern = /^09\d{9}$/;
const fixedLimit = DIVAR_DAILY_LIMIT;

export const tehranDay = date => day.format(date);
export function normalizeDigits(value) {
  return typeof value === "string" ? value.trim()
    .replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)) : "";
}

function storageKey(input) {
  const key = Buffer.from(input || "", "base64");
  if (key.length !== 32 || key.toString("base64") !== input) throw new Error("DIVAR_POOL_NOT_CONFIGURED");
  return key;
}

function seal(token, key, phone) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from("divar-pool/" + phone));
  const bytes = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64");
}

function open(account, key) {
  try {
    const bytes = Buffer.from(account.token, "base64");
    const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    cipher.setAAD(Buffer.from("divar-pool/" + account.phone));
    cipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString("utf8");
  } catch {
    throw new Error("DIVAR_TOKEN_INVALID");
  }
}

function usedToday(row, now) {
  const usedOn = row.quotaDay || (row.lastUsedAt && tehranDay(row.lastUsedAt));
  return usedOn === tehranDay(now) ? row.dailyLookups ?? 0 : 0;
}

export async function accountOverview(now = new Date()) {
  const rows = await DivarAccount.find({ status: { $ne: "removed" } })
    .select(fields).sort({ createdAt: -1 }).lean();
  const accounts = rows.map(row => {
    const dailyLookups = usedToday(row, now);
    let status = row.status;
    if (row.cooldownUntil > now) status = "quarantined";
    else if (dailyLookups >= fixedLimit) status = "exhausted";
    else if (row.status === "pending_verification" && !(row.pendingAuth?.expiresAt > now)) status = "expired";
    else if (["active", "exhausted", "quarantined"].includes(row.status) &&
      (row.status !== "active" || row.quotaDay !== tehranDay(now))) status = "expired";
    return {
      phone: row.phone, status, dailyLookups, dailyLimit: fixedLimit, totalLookups: row.totalLookups || 0,
      lastUsedAt: row.lastUsedAt || null, lastVerifiedAt: row.lastVerifiedAt || null,
    };
  });
  const active = accounts.filter(row => row.status === "active");
  return { ok: true, accounts, stats: {
    total: accounts.length, active: active.length, dailyLimit: fixedLimit,
    dailyLookups: accounts.reduce((sum, row) => sum + row.dailyLookups, 0),
    remaining: active.reduce((sum, row) => sum + Math.max(0, fixedLimit - row.dailyLookups), 0),
  } };
}

export async function initiateAccountOnboarding(phone, { tokenKey, fetchImpl, now = new Date() } = {}) {
  storageKey(tokenKey);
  if (!phonePattern.test(phone)) throw new Error("INVALID_PHONE");
  // Automatic index creation is disabled on production. Establish uniqueness
  // before requesting an SMS so simultaneous registrations cannot split a budget.
  await DivarAccount.collection.createIndex({ phone: 1 }, { unique: true });
  await DivarAccount.collection.createIndex({ purgeAfter: 1 }, { expireAfterSeconds: 0 });
  const sessionId = randomUUID();
  try {
    await DivarAccount.updateOne({
      phone, $and: [
        { $or: [{ loginAfter: null }, { loginAfter: { $lte: now } }] },
        { $or: [{ cooldownUntil: null }, { cooldownUntil: { $lte: now } }] },
        { $or: [{ quotaDay: { $ne: tehranDay(now) } }, { dailyLookups: { $lt: fixedLimit } }] },
      ],
    }, {
      $set: { phone, status: "unverified", dailyLimit: fixedLimit, sessionId, loginAfter: new Date(+now + 60_000) },
      $unset: { token: 1, pendingAuth: 1, purgeAfter: 1 },
    }, { upsert: true, maxTimeMS });
  } catch (error) {
    if (error.code === 11000) throw new Error("DIVAR_POOL_PAUSED");
    throw error;
  }
  const session = await beginDivarLogin(phone, fetchImpl);
  const saved = await DivarAccount.updateOne({ phone, sessionId, status: "unverified" }, {
    $set: { status: "pending_verification", pendingAuth: { ...session, expiresAt: new Date(+now + 300_000) } },
  }, { maxTimeMS });
  if (!saved.matchedCount) throw new Error("NO_PENDING_SESSION");
}

export async function manualVerifyOtp(phone, code, { tokenKey, fetchImpl, clock = () => new Date() } = {}) {
  const key = storageKey(tokenKey);
  const otp = normalizeDigits(code);
  if (!phonePattern.test(phone) || !/^\d{4,8}$/.test(otp)) throw new Error("INVALID_LOGIN_INPUT");
  const account = await DivarAccount.findOne({
    phone, status: "pending_verification", sessionId: { $type: "string" }, "pendingAuth.expiresAt": { $gt: clock() },
  }).select("+pendingAuth +sessionId").lean();
  if (!account) throw new Error("NO_PENDING_SESSION");
  const token = await finishDivarLogin(account.pendingAuth, otp, fetchImpl);
  const now = clock();
  const saved = await DivarAccount.updateOne({
    phone, sessionId: account.sessionId, status: "pending_verification", "pendingAuth.expiresAt": { $gt: now },
  }, {
    $set: {
      token: seal(token, key, phone), status: "active", lastVerifiedAt: now,
      quotaDay: tehranDay(now), dailyLookups: usedToday(account, now), dailyLimit: fixedLimit,
    },
    $unset: { pendingAuth: 1, cooldownUntil: 1 },
  }, { maxTimeMS });
  if (!saved.matchedCount) throw new Error("NO_PENDING_SESSION");
}

export async function removeAccount(phone) {
  // Retain the spent quota across removal/re-addition on the same day.
  return DivarAccount.updateOne({ phone, status: { $ne: "removed" } }, {
    $set: { status: "removed", purgeAfter: new Date(Date.now() + 86_400_000) },
    $unset: { token: 1, pendingAuth: 1, sessionId: 1 },
  }, { maxTimeMS });
}

function available(now) {
  return {
    status: "active", token: { $type: "string" }, quotaDay: tehranDay(now),
    dailyLookups: { $lt: fixedLimit },
    $or: [{ cooldownUntil: null }, { cooldownUntil: { $lte: now } }],
  };
}

export async function poolAvailable(tokenKey, now = new Date()) {
  storageKey(tokenKey);
  return Boolean(await DivarAccount.exists(available(now)).maxTimeMS(maxTimeMS));
}

// Selection and verification already enforce expiry. Purge old secrets as
// well, without touching the day's counters or a concurrent new login.
export async function expirePoolSessions(now = new Date()) {
  await DivarAccount.updateMany({
    $or: [
      { status: "active", quotaDay: { $ne: tehranDay(now) } },
      { status: "pending_verification", "pendingAuth.expiresAt": { $lte: now } },
      { status: "pending_verification", sessionId: null },
    ],
  }, {
    $set: { status: "expired" }, $unset: { token: 1, sessionId: 1, pendingAuth: 1 },
  }, { maxTimeMS });
}

export async function lookupContactWithPool(listingToken, { tokenKey, fetchImpl, now = new Date() } = {}) {
  const key = storageKey(tokenKey);
  // Reserve before any external request. Errors and empty results spend one
  // lookup. Losing a worker cannot return a possibly spent slot to the pool.
  const account = await DivarAccount.findOneAndUpdate(available(now), {
    $inc: { dailyLookups: 1, totalLookups: 1 }, $set: { lastUsedAt: now },
  }, { sort: { lastUsedAt: 1, _id: 1 }, returnDocument: "after", maxTimeMS })
    .select("+token +sessionId").lean();
  if (!account) return { error: "POOL_EXHAUSTED" };
  try {
    return { phone: await fetchDivarContact(listingToken, open(account, key), fetchImpl) };
  } catch (error) {
    const blocked = ["DIVAR_ACCESS_BLOCKED", "DIVAR_CAPTCHA_REQUIRED"].includes(error.message);
    if (blocked || error.message === "DIVAR_TOKEN_INVALID") {
      const changes = blocked
        ? { cooldownUntil: new Date(+now + 4 * 60 * 60_000), status: "quarantined" }
        : { status: "expired" };
      await DivarAccount.updateOne({ _id: account._id, sessionId: account.sessionId }, {
        $set: changes, $unset: { token: 1 },
      }, { maxTimeMS });
    }
    throw error;
  }
}
