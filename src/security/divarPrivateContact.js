import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  beginDivarLogin,
  fetchDivarContact,
  finishDivarLogin,
} from "../collector/divarPrivateContact.js";

export const DIVAR_PRIVATE_CONTACT_PATH = "/divar/v1/private-contact";
export const DIVAR_PRIVATE_LOGIN_PATH = `${DIVAR_PRIVATE_CONTACT_PATH}/login`;
export const DIVAR_PRIVATE_VERIFY_PATH = `${DIVAR_PRIVATE_CONTACT_PATH}/verify`;
export const DIVAR_PRIVATE_LOOKUP_PATH = `${DIVAR_PRIVATE_CONTACT_PATH}/contact`;
const PENDING_MS = 5 * 60_000;
const LOGIN_LIMIT = 5;
const LOOKUP_LIMIT = 10;

function validKey(value) {
  if (typeof value !== "string" || !value) return null;
  const key = Buffer.from(value, "base64");
  return key.length === 32 && key.toString("base64") === value ? key : null;
}

export function createDivarPrivateContact(options, identity, { fetchImpl = fetch, now = Date.now } = {}) {
  if (!options?.privateContactEnabled || (!identity.enabled && !identity.client?.configured)) return null;
  const key = validKey(options.tokenKey);
  if (!key) return null;

  const budgets = new Map();
  function retryAfter(subject, kind) {
    const limit = kind === "lookup" ? LOOKUP_LIMIT : LOGIN_LIMIT;
    const current = now();
    const cutoff = current - 60_000;
    const map = budgets.get(kind) || new Map();
    for (const [id, times] of map) {
      if (times.at(-1) <= cutoff) map.delete(id);
      else break;
    }
    const times = (map.get(subject) || []).filter((time) => time > cutoff);
    if (times.length >= limit) return Math.ceil((times[0] - cutoff) / 1_000);
    map.delete(subject);
    map.set(subject, [...times, current]);
    budgets.set(kind, map);
    return 0;
  }

  function seal(token, sessionDigest) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(sessionDigest));
    const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
  }

  function open(ciphertext, sessionDigest) {
    const bytes = Buffer.from(ciphertext, "base64");
    if (bytes.length < 28) throw new Error("DIVAR_PRIVATE_TOKEN_INVALID");
    const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(sessionDigest));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
  }

  const update = (session, pending, changes) => identity.repository.updateDivarPrivateSession(
    session.sessionDigest,
    new Date(now()),
    pending,
    changes,
  );

  const get = (session) => identity.repository.getDivarPrivateSession(
    session.sessionDigest,
    new Date(now()),
  );

  return {
    retryAfter,
    async status(session) {
      const current = await get(session);
      if (!current?.divarPrivateConnectedUntil) return { status: "disconnected" };
      const expiry = Math.min(
        Date.parse(current.divarPrivateConnectedUntil),
        Date.parse(current.expiresAt),
        Date.parse(session.session.expiresAt),
      );
      return expiry > now()
        ? { status: "connected", expiresAt: new Date(expiry).toISOString() }
        : { status: "expired" };
    },
    async begin(session, phone) {
      const login = await beginDivarLogin(phone, fetchImpl);
      const pending = {
        digest: identity.digest(`divar-private:${randomBytes(32).toString("base64url")}`),
        did: login.did,
        cdid: login.cdid,
        preAuthSessionId: login.preAuthSessionId,
        deviceId: login.deviceId,
        expiresAt: new Date(now() + PENDING_MS),
        claimed: false,
      };
      return await update(session, null, { divarPrivatePending: pending })
        ? { status: "verification-required" }
        : null;
    },
    async verify(session, code) {
      const current = await get(session);
      const pending = current?.divarPrivatePending;
      if (!pending || pending.claimed || new Date(pending.expiresAt).getTime() <= now()) return null;
      const claimed = await update(
        session,
        { digest: pending.digest, claimed: false },
        { divarPrivatePending: { ...pending, claimed: true } },
      );
      if (!claimed) return null;
      let token;
      try {
        token = await finishDivarLogin({
          did: pending.did,
          cdid: pending.cdid,
          preAuthSessionId: pending.preAuthSessionId,
          deviceId: pending.deviceId,
        }, code, fetchImpl);
      } catch (error) {
        await update(
          session,
          { digest: pending.digest, claimed: true },
          { divarPrivatePending: null },
        );
        throw error;
      }
      const connectedUntil = new Date(Math.min(
        Date.parse(current.expiresAt),
        Date.parse(session.session.expiresAt),
      ));
      const saved = await update(
        session,
        { digest: pending.digest, claimed: true },
        {
          divarPrivatePending: null,
          divarPrivateEncryptedToken: seal(token, session.sessionDigest),
          divarPrivateConnectedUntil: connectedUntil,
        },
      );
      return saved ? { status: "connected", expiresAt: connectedUntil.toISOString() } : null;
    },
    async lookup(session, listingToken) {
      const current = await get(session);
      if (!current?.divarPrivateEncryptedToken || !current.divarPrivateConnectedUntil) return null;
      const expiry = Math.min(
        Date.parse(current.divarPrivateConnectedUntil),
        Date.parse(current.expiresAt),
        Date.parse(session.session.expiresAt),
      );
      if (expiry <= now()) return null;
      const token = open(current.divarPrivateEncryptedToken, session.sessionDigest);
      const phone = await fetchDivarContact(listingToken, token, fetchImpl);
      return { phone };
    },
    async disconnect(session) {
      return await update(session, null, {
        divarPrivatePending: null,
        divarPrivateEncryptedToken: null,
        divarPrivateConnectedUntil: null,
      });
    },
  };
}
