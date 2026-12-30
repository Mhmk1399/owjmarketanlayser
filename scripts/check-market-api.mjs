import { randomUUID } from "node:crypto";

// Run in the existing Web container. Never send a user ID, read a listing,
// print response bodies, or pass credentials through the host shell.
export async function checkMarketApi(env, request = fetch, log = console.log) {
  const base = env.OWJ_ANALYTICS_INTERNAL_BASE_URL;
  const token = env.OWJ_WEB_TO_ANALYTICS_SERVICE_TOKEN;
  if (base !== "http://analytics:4567" || !token) throw new Error("Check the local Web service configuration");
  const probes = [
    ["/ready", {}, 200, "ready"],
    ["/internal/v1/market/catalog", {}, 401, "unauthorized"],
    ["/internal/v1/market/catalog", { authorization: "Bearer " + token, "x-owj-service": "owj-web" }, 401, "invalid-delegation"],
  ];
  for (const [path, credentials, status, expected] of probes) {
    const requestId = randomUUID();
    const response = await request(base + path, {
      headers: { ...credentials, "x-correlation-id": requestId },
      redirect: "error", signal: AbortSignal.timeout(5000),
    });
    const result = await response.json().catch(() => null);
    const matches = response.status === status && (path === "/ready"
      ? result?.status === expected && result.webIdentity === "configured"
      : result?.error === expected && result.requestId === requestId);
    log(`${matches ? "PASS" : "FAIL"} GET ${path} HTTP ${response.status} (expected ${status} ${expected})` +
      (path === "/ready" ? "" : " requestId=" + requestId));
    if (!matches) throw new Error("Check the running Web and Analytics revisions, identity URLs and service credentials");
  }
}

if (import.meta.main) {
  try {
    await checkMarketApi(process.env);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
