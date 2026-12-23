import mongoose from "mongoose";

const { Schema } = mongoose;

const divarAccountSchema = new Schema(
  {
    phone: {
      type: String,
      required: true,
      unique: true,
      match: /^09\d{9}$/,
      index: true,
    },
    token: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      required: true,
      enum: ["unverified", "active", "pending_verification", "exhausted", "quarantined", "expired"],
      default: "pending_verification",
      index: true,
    },
    assignedIp: {
      type: String,
      default: null,
    },
    dailyLookups: {
      type: Number,
      default: 0,
      min: 0,
    },
    dailyLimit: {
      type: Number,
      default: 20,
    },
    totalLookups: {
      type: Number,
      default: 0,
      min: 0,
    },
    cooldownUntil: {
      type: Date,
      default: null,
      index: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    lastVerifiedAt: {
      type: Date,
      default: null,
    },
    // Temporary credentials while waiting for OTP from SMS Forwarder
    pendingAuth: {
      type: new Schema(
        {
          did: String,
          cdid: String,
          preAuthSessionId: String,
          deviceId: String,
          expiresAt: Date,
        },
        { _id: false }
      ),
      default: null,
    },
  },
  {
    timestamps: true,
    collection: "divar_accounts",
  }
);

// Helper to check if account is ready for use
divarAccountSchema.methods.isAvailable = function () {
  const now = new Date();
  if (this.status !== "active" || !this.token) return false;
  if (this.cooldownUntil && this.cooldownUntil > now) return false;
  if (this.dailyLookups >= this.dailyLimit) return false;
  return true;
};

export const DivarAccount = mongoose.models.DivarAccount || mongoose.model("DivarAccount", divarAccountSchema);