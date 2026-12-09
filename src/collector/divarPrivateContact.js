import { randomUUID } from "node:crypto";

// Separate from the public crawler: callers must provide access control,
// protected session storage and an authorized destination for any result.
const ORIGIN = "https://api.divar.ir";
const MAX_RESPONSE_BYTES = 128 * 1024;
const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;
const cookie = (session) => `did=${session.did}; cdid=${session.cdid}; city=tehran; multi-city=tehran%7C; theme=dark`;
const headers = (session, consume = false) => ({
  accept: consume ? "application/json, text/plain, */*" : "application/json-divar-filled",
  "content-type": "application/json", origin: "https://divar.ir", referer: "https://divar.ir/",
  "x-standard-divar-error": "true", cookie: cookie(session),
  ...(consume ? { rid: "passwordless", "st-auth-mode": "cookie" } : {}),
});

async function post(path, body, requestHeaders, fetcher) {
  const response = await fetcher(`${ORIGIN}${path}`, {
    method: "POST", headers: requestHeaders, body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000), redirect: "error",
  });
  if ([401, 403, 429].includes(response.status)) throw new Error("DIVAR_ACCESS_BLOCKED");
  if (!response.ok || !response.body) throw new Error("DIVAR_REQUEST_FAILED");
  const reader = response.body.getReader();
  let size = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error("DIVAR_RESPONSE_TOO_LARGE"); }
    chunks.push(value);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new Error("DIVAR_RESPONSE_INVALID"); }
  return { data, headers: response.headers };
}

function hiddenField(data, key) {
  const widgets = data?.page?.widget_list;
  if (!Array.isArray(widgets)) return null;
  const field = widgets.find(widget => widget?.widget_type === "I_HIDDEN_ROW" && widget?.data?.string_field?.key === key)?.data?.string_field?.default;
  return typeof field === "string" && field.length <= 2048 ? field : null;
}

export async function beginDivarLogin(phone, fetcher = fetch) {
  if (!/^09\d{9}$/.test(phone)) throw new Error("INVALID_PHONE");
  const session = { did: randomUUID(), cdid: randomUUID() };
  await post("/v8/auth/open-initiate-page", { specification: { page: 0, is_reload: false } }, headers(session), fetcher);
  const { data } = await post("/v8/auth/open-initiate-page", { specification: { page: 1, data: { data: { phone: { str: { value: phone } } }, online_request_response_data: {} }, is_reload: false } }, headers(session), fetcher);
  const preAuthSessionId = hiddenField(data, "pre_auth_session_id"), deviceId = hiddenField(data, "device_id");
  if (!preAuthSessionId || !deviceId) throw new Error("DIVAR_LOGIN_RESPONSE_INVALID");
  return { ...session, preAuthSessionId, deviceId };
}

export async function finishDivarLogin(session, code, fetcher = fetch) {
  if (!session?.did || !session?.cdid || !session?.preAuthSessionId || !session?.deviceId || !/^\d{4,8}$/.test(code)) throw new Error("INVALID_LOGIN_INPUT");
  const { data, headers: responseHeaders } = await post("/v8/authenticate/signinup/code/consume", { preAuthSessionId: session.preAuthSessionId, deviceId: session.deviceId, userInputCode: code }, headers(session, true), fetcher);
  if (data?.status && data.status !== "OK") throw new Error("DIVAR_LOGIN_REJECTED");
  const cookies = responseHeaders.getSetCookie?.() || [];
  const match = cookies.join("; ").match(/(?:^|;\s*)sAccessToken=([^;]+)/);
  if (!match || match[1].length > 8192) throw new Error("DIVAR_LOGIN_RESPONSE_INVALID");
  return decodeURIComponent(match[1]);
}

export function extractPhoneFromContactResponse(data) {
  if (!Array.isArray(data?.widget_list)) return null;
  for (const widget of data.widget_list) {
    for (const raw of [widget?.data?.action?.payload?.phone_number, widget?.data?.value]) {
      if (typeof raw !== "string") continue;
      let digits = raw.replace(/\D/g, "");
      if (/^989\d{9}$/.test(digits)) digits = `0${digits.slice(2)}`;
      else if (/^9\d{9}$/.test(digits)) digits = `0${digits}`;
      if (/^09\d{9}$/.test(digits)) return digits;
    }
  }
  return null;
}

export async function fetchDivarContact(listingToken, accessToken, fetcher = fetch) {
  if (!TOKEN.test(listingToken) || typeof accessToken !== "string" || !accessToken || accessToken.length > 8192 || /[\r\n]/.test(accessToken)) throw new Error("INVALID_CONTACT_INPUT");
  const { data } = await post(`/v8/postcontact/web/contact_info_v2/${listingToken}`, {}, { "content-type": "application/json", accept: "application/json", "x-standard-divar-error": "true", authorization: `Basic ${accessToken}` }, fetcher);
  if (String(data?.hip_action?.method || "").toUpperCase() === "CAPTCHA") throw new Error("DIVAR_CAPTCHA_REQUIRED");
  return extractPhoneFromContactResponse(data);
}
