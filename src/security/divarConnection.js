import { randomBytes } from "node:crypto";

export const DIVAR_CONNECTION_PATH = "/divar/v1/connection";
export const DIVAR_CALLBACK_PATH = "/divar/v1/callback";
export const DIVAR_LISTING_TOKEN = /^[A-Za-z0-9_-]{1,200}$/;
const AUTHORIZE_URL = "https://oauth.divar.ir/oauth2/auth";
const TOKEN_URL = "https://oauth.divar.ir/oauth2/token";
const USER_URL = "https://open-api.divar.ir/v1/open-platform/users";
const SCOPE = "USER_ID";
const PENDING_MS = 5 * 60_000;

async function providerJson(fetchImpl, url, options) {
  const response = await fetchImpl(url, { ...options, redirect: "error", signal: AbortSignal.timeout(8_000) });
  if (!response.ok) {
    await response.body?.cancel();
    return { status: response.status };
  }
  const reader = response.body?.getReader();
  if (!reader) return { status: 502 };
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 16_384) {
      await reader.cancel();
      return { status: 502 };
    }
    chunks.push(value);
  }
  return { status: response.status, data: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
}

export function createDivarConnection(options, identity, { fetchImpl = fetch, now = Date.now } = {}) {
  if (!options?.enabled || !identity.enabled) return null;
  const { clientId, clientSecret, apiKey } = options;
  if (![clientId, clientSecret, apiKey].every(value => typeof value === "string" && value.trim())) return null;
  const redirectUri = new URL(DIVAR_CALLBACK_PATH, identity.dashboardOrigin).href;
  const update = (session, pending, changes) => identity.repository.updateDivarSession(
    session.sessionDigest, new Date(now()), pending, changes,
  );

  async function verifyAccount(code) {
    try {
      const { status, data } = await providerJson(fetchImpl, TOKEN_URL, {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret,
          grant_type: "authorization_code", redirect_uri: redirectUri }),
      });
      if (status === 400) return { result: "authorization-expired" };
      if (!data || typeof data.access_token !== "string" || !/^[\x21-\x7e]{1,8192}$/.test(data.access_token)
        || String(data.token_type).toLowerCase() !== "bearer" || !Number.isSafeInteger(data.expires_in) || data.expires_in <= 0) {
        return { result: "temporary-failure" };
      }
      if (typeof data.scope === "string" && !data.scope.split(/\s+/).includes(SCOPE)) return { result: "permission-denied" };
      const expiresAt = now() + Math.min(data.expires_in, 28_800) * 1_000;
      const user = await providerJson(fetchImpl, USER_URL, {
        method: "GET", headers: { accept: "application/json", "x-api-key": apiKey, authorization: `Bearer ${data.access_token}` },
      });
      if (user.status === 401) return { result: "authorization-expired" };
      if (user.status === 403 || (user.data && !user.data.user_id)) return { result: "permission-denied" };
      if (typeof user.data?.user_id !== "string") return { result: "temporary-failure" };
      if (expiresAt <= now()) return { result: "authorization-expired" };
      return { result: "connected", expiresAt };
    } catch {
      return { result: "temporary-failure" };
    }
  }

  return {
    status(session) {
      if (!session.divarConnectedUntil) return { status: "disconnected" };
      const expiry = Math.min(Date.parse(session.divarConnectedUntil), Date.parse(session.session.expiresAt));
      return expiry > now() ? { status: "connected", expiresAt: new Date(expiry).toISOString() } : { status: "expired" };
    },
    async begin(session, listingToken) {
      const state = randomBytes(32).toString("base64url");
      const pending = { digest: identity.digest(`divar:${state}`), listingToken, expiresAt: new Date(now() + PENDING_MS), claimed: false };
      if (!await update(session, null, { divarPending: pending })) return null;
      const url = new URL(AUTHORIZE_URL);
      url.search = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope: SCOPE, state });
      return url.href;
    },
    async complete(session, query) {
      const state = query.get("state");
      if (query.getAll("state").length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(state || "")) return null;
      const digest = identity.digest(`divar:${state}`);
      // Claim once before contacting Divar. A reconnect or disconnect replaces
      // the pending state and prevents a late callback from restoring it.
      const current = await identity.repository.getSession(session.sessionDigest);
      const pending = current?.divarPending;
      if (pending?.digest !== digest) return null;
      if (!await update(session, { digest, claimed: false }, { divarPending: { ...pending, claimed: true } })) return null;

      const code = query.get("code");
      let outcome = { result: "cancelled" };
      if (new Date(pending.expiresAt).getTime() <= now()) outcome = { result: "authorization-expired" };
      else if (query.has("error") && query.get("error") !== "access_denied") outcome = { result: "temporary-failure" };
      else if (!query.has("error") && code) {
        outcome = query.getAll("code").length === 1 && code.length <= 2048
          ? await verifyAccount(code) : { result: "temporary-failure" };
      }
      const changes = { divarPending: null };
      if (outcome.result === "connected") changes.divarConnectedUntil = new Date(outcome.expiresAt);
      const saved = await update(session, { digest, claimed: true }, changes);
      return { listingToken: pending.listingToken, result: saved ? outcome.result : "authorization-expired" };
    },
    disconnect(session) {
      return update(session, null, { divarPending: null, divarConnectedUntil: null });
    },
  };
}
