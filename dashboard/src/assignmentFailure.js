export async function assignmentFailure(response) {
  const body = await response.json().catch(() => ({}));
  const candidate = body?.requestId || body?.error?.requestId || response.headers.get("X-Correlation-Id") || "";
  return Object.assign(new Error("Assignment request failed"), {
    status: response.status,
    requestId: /^[A-Za-z0-9._:-]{1,128}$/.test(candidate) ? candidate : "",
  });
}
