import { BUYER_MATCH_AMENITIES } from "../search/buyerMatcher.js";

const ALLOWED_SCOPES = new Set(["analytics:catalog", "analytics:read", "analytics:operate", "analytics:admin"]);

function contractError(code, message, status = 502) {
  return Object.assign(new Error(message), { code, status });
}

function assertIdentityResponse(value) {
  if (!value || value.version !== 1 || !/^[a-f0-9]{24}$/.test(value.subject || "")) {
    throw contractError("identity-provider-invalid-response", "Web returned an invalid Analytics identity response");
  }
  if (value.accountStatus !== "active" || !Array.isArray(value.scopes)
    || value.scopes.some((scope) => !ALLOWED_SCOPES.has(scope))) {
    throw contractError("analytics-access-denied", "Web did not authorize Analytics access", 403);
  }
  const catalogOnly = value.scopes.length === 1 && value.scopes[0] === "analytics:catalog";
  if (!catalogOnly && (!value.scopes.includes("analytics:read") || value.scopes.includes("analytics:catalog"))) {
    throw contractError("analytics-access-denied", "Web did not grant Analytics read access", 403);
  }
  const expiresAt = new Date(value.sessionExpiresAt);
  const checkedAt = new Date(value.authorizationCheckedAt);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()
    || !Number.isFinite(checkedAt.getTime())) {
    throw contractError("identity-provider-invalid-response", "Web returned invalid identity timestamps");
  }
  return {
    subject: value.subject,
    scopes: [...new Set(value.scopes)],
    accountStatus: value.accountStatus,
    sessionExpiresAt: expiresAt,
    authorizationCheckedAt: checkedAt,
    authorizationCacheMaxAgeSeconds: Math.min(60, Math.max(0,
      Number(value.authorizationCacheMaxAgeSeconds) || 0)),
  };
}

export class WebIdentityClient {
  constructor({ exchangeUrl, statusUrl, serviceToken, timeoutMs = 2_000, fetchImpl = fetch }) {
    this.exchangeUrl = exchangeUrl;
    this.statusUrl = statusUrl;
    this.serviceToken = serviceToken;
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
  }

  get configured() {
    return Boolean(this.exchangeUrl && this.statusUrl && this.serviceToken);
  }

  async request(url, body, requestId, { timeoutMs = this.timeoutMs, allowedStatuses = [401, 403] } = {}) {
    if (!this.configured) {
      throw contractError("identity-provider-not-configured", "Web identity integration is not configured", 503);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await this.fetchImpl(url, {
        method: "POST",
        redirect: "error",
        signal: controller.signal,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: `Bearer ${this.serviceToken}`,
          "x-owj-service": "owj-analytics",
          ...(requestId ? { "x-request-id": requestId } : {}),
        },
        body: JSON.stringify(body),
      });
      const value = await response.json().catch(() => null);
      if (!response.ok) {
        const status = allowedStatuses.includes(response.status) ? response.status : 502;
        const code = typeof value?.error === "string" ? value.error : value?.error?.code;
        throw contractError(typeof code === "string" ? code : "identity-provider-rejected",
          value?.message || "Web identity provider rejected the request", status);
      }
      return value;
    } catch (error) {
      if (error.name === "AbortError") {
        throw contractError("identity-provider-timeout", "Web identity provider timed out", 503);
      }
      if (error.status) throw error;
      throw contractError("identity-provider-unavailable", "Web identity provider is unavailable", 503);
    } finally {
      clearTimeout(timer);
    }
  }

  async exchange({ code, codeVerifier, redirectUri, state, requestId }) {
    return assertIdentityResponse(await this.request(this.exchangeUrl, {
      version: 1, code, codeVerifier, redirectUri, state,
    }, requestId));
  }

  async status({ subject, authorizationEstablishedAt, requestId, scenarioScope }) {
    const response = await this.request(this.statusUrl, {
      version: 1, subject, authorizationEstablishedAt, ...(scenarioScope && { scenarioScope }),
    }, requestId, { allowedStatuses: [401, 403, 404, 410] });
    const verified = assertIdentityResponse(response);
    if (scenarioScope && Array.isArray(response.scenarioMembers)) verified.scenarioMembers = response.scenarioMembers;
    return verified;
  }

  async customerMatches({ subject, authorizationEstablishedAt, listing, requestId }) {
    // Owj owns the customer records and performs the comparison. Send only
    // property facts from the database, never a caller-selected account.
    const pick = (obj, keys) => Object.fromEntries(keys.flatMap(key =>
      obj?.[key] == null ? [] : [[key, obj[key]]]));
    const result = await this.request(new URL("customer-matches", this.exchangeUrl).href, {
      version: 1, subject, authorizationEstablishedAt,
      listing: {
        ...pick(listing, ["subcategory", "neighborhood", "district"]),
        pricing: pick(listing.pricing, ["currency", "price", "deposit", "rent"]),
        property: pick(listing.property, ["area", "rooms", "constructionYear", "yearBuilt"]),
        amenities: pick(listing.amenities, BUYER_MATCH_AMENITIES),
      },
    }, requestId, { timeoutMs: Math.max(this.timeoutMs, 6000), allowedStatuses: [401, 403, 429, 503] });
    const invalid = () => contractError("invalid-customer-matches", "Invalid customer matches");
    const validPercent = value => Number.isInteger(value) && value >= 0 && value <= 100;
    if (result?.version !== 1 || !Array.isArray(result.matches) || result.matches.length > 20 ||
        typeof result.truncated !== "boolean") throw invalid();
    const scope = result.scope ?? "own";
    if (!["own", "team", "all"].includes(scope)) throw invalid();
    const matches = result.matches.map(row => {
      if (!/^[a-f0-9]{24}$/i.test(row?.id) || typeof row.name !== "string" || row.name.length > 256 ||
          !validPercent(row.score) || !validPercent(row.evidencePercent) || !Array.isArray(row.reasons) ||
          row.reasons.some(reason => typeof reason !== "string" || reason.length > 120)) throw invalid();
      const { id, name, score, evidencePercent, reasons, consultant } = row;
      if (consultant != null && (typeof consultant !== "string" || consultant.length > 120)) throw invalid();
      return { id, name, score, evidencePercent, reasons, ...(scope !== "own" && { consultant: consultant ?? null }) };
    });
    return { version: 1, scope, matches, truncated: result.truncated };
  }

  async pushDevice({ subject, authorizationEstablishedAt, action, endpoint, keys, requestId }) {
    const result = await this.request(new URL("push", this.exchangeUrl).href, {
      version: 1, subject, authorizationEstablishedAt, action, endpoint, keys,
    }, requestId, { timeoutMs: action === "test" ? 11000 : this.timeoutMs,
      allowedStatuses: [400, 401, 403, 404, 409, 429, 503] });
    if (result?.version !== 1) throw contractError("invalid-push-response", "Invalid response from Web");
    if (action === "settings" && result.accountId === subject) {
      return { accountId: subject, configured: result.configured === true, publicKey: result.publicKey || null };
    }
    if (action === "settings" || result.ok !== true) throw contractError("invalid-push-response", "Invalid response from Web");
    return { ok: true };
  }

  async listingAssignments({ subject, authorizationEstablishedAt, action, tokens, token, requestId }) {
    const requested = new Set(action === "summary" ? tokens : [token]);
    const value = await this.request(new URL("listing-assignments", this.exchangeUrl).href, {
      version: 1, subject, authorizationEstablishedAt, action,
      ...(action === "summary" ? { tokens } : { token }),
    }, requestId, {
      // Web confirms the source listing with the market API before saving.
      timeoutMs: Math.max(this.timeoutMs, 8_000), allowedStatuses: [400, 401, 403, 404, 409, 413, 429, 503],
    });
    const invalid = () => contractError("invalid-assignment-response", "Web returned invalid listing assignments");
    if (value?.version !== 1 || !Array.isArray(value.listings) || value.listings.length !== requested.size) throw invalid();
    const listings = value.listings.map((row) => {
      if (!requested.delete(row?.token) || typeof row.assignedToMe !== "boolean" || !Array.isArray(row.assignees)) throw invalid();
      return { token: row.token, assignedToMe: row.assignedToMe, assignees: row.assignees.map((person) => {
        if (typeof person?.name !== "string" || typeof person.isMe !== "boolean") throw invalid();
        return { name: person.name, isMe: person.isMe };
      }) };
    });
    return { version: 1, listings };
  }
}

export const WEB_ANALYTICS_SCOPES = ALLOWED_SCOPES;

