import { authorizeAnalyticsRequest } from "./authorization.js";

const marketScopes = new Set(["analytics:catalog", "analytics:read", "analytics:operate", "analytics:admin"]);

// Web sends the original session's issued-at time, not the current request
// time. Keep that value intact so Web can enforce account and agency revocation.
function validIssuedAt(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
  const issued = Date.parse(value);
  return issued > 0 && issued <= Date.now() + 60_000 &&
    new Date(issued).toISOString() === (value.length === 20 ? value.slice(0, -1) + ".000Z" : value);
}

export async function authorizeMarketDelegation(request, pathname, security, identity, requestId, requiredScope, scenarioScope) {
  // Authenticate on the original internal path before any route translation.
  const service = authorizeAnalyticsRequest(request, pathname, security);
  const classification = { ...service.classification, requiredScope };
  const deny = (status, error) => ({ ok: false, status, error, classification });
  if (classification.audience !== "service" || !marketScopes.has(requiredScope)) return deny(403, "forbidden");
  if (!service.ok) return deny(service.status, service.error);
  const subject = request.headers["x-owj-subject"];
  const authorizationEstablishedAt = request.headers["x-owj-authorization-established-at"];
  if (request.headers.origin !== undefined || request.headers["x-owj-service"] !== "owj-web" ||
      typeof subject !== "string" || !/^[a-f0-9]{24}$/.test(subject) || !validIssuedAt(authorizationEstablishedAt)) {
    return deny(401, "invalid-delegation");
  }

  if (typeof identity?.client?.status !== "function" || identity.client.configured === false)
    return deny(503, "identity-provider-not-configured");
  let verified;
  try {
    verified = await identity.client.status({ subject, authorizationEstablishedAt, requestId, ...(scenarioScope && { scenarioScope }) });
  } catch (error) {
    if (error?.status === 401) return deny(401, "unauthorized");
    if ([403, 404, 410].includes(error?.status)) return deny(403, "forbidden");
    return deny(503, "identity-provider-unavailable");
  }

  // Never consume a role, grant, or account status from the incoming headers.
  if (verified?.subject !== subject || verified.accountStatus !== "active") return deny(403, "forbidden");
  const { scopes } = verified;
  if (!Array.isArray(scopes) || scopes.some(scope => !marketScopes.has(scope)) ||
      (scopes.includes("analytics:catalog") ? scopes.length !== 1 : !scopes.includes("analytics:read"))) {
    return deny(403, "forbidden");
  }
  const catalogReader = requiredScope === "analytics:catalog" && scopes.includes("analytics:read");
  if (!catalogReader && !scopes.includes(requiredScope)) return deny(403, "forbidden");
  return { ok: true, principal: subject, scopes, authorizationEstablishedAt, classification,
    ...(scenarioScope && { scenarioMembers: verified.scenarioMembers }) };
}
