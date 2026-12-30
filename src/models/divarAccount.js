import mongoose from "mongoose";

export const DIVAR_DAILY_LIMIT = 9;
const { Schema } = mongoose;

const divarAccountSchema = new Schema({
  phone: { type: String, required: true, unique: true, match: /^09\d{9}$/ },
  // Pool credentials are encrypted and never part of a status query.
  token: { type: String, select: false },
  sessionId: { type: String, select: false },
  status: {
    type: String, required: true,
    enum: ["unverified", "active", "pending_verification", "exhausted", "quarantined", "expired", "removed"],
    default: "unverified", index: true,
  },
  quotaDay: String,
  dailyLookups: { type: Number, default: 0, min: 0 },
  dailyLimit: { type: Number, default: DIVAR_DAILY_LIMIT, max: DIVAR_DAILY_LIMIT },
  totalLookups: { type: Number, default: 0, min: 0 },
  cooldownUntil: Date,
  lastUsedAt: Date,
  lastVerifiedAt: Date,
  loginAfter: Date,
  purgeAfter: { type: Date, expires: 0 },
  pendingAuth: {
    type: new Schema({
      did: String, cdid: String, preAuthSessionId: String, deviceId: String, expiresAt: Date,
    }, { _id: false }),
    select: false,
  },
}, { timestamps: true, collection: "divar_accounts" });

export const DivarAccount = mongoose.models.DivarAccount || mongoose.model("DivarAccount", divarAccountSchema);
