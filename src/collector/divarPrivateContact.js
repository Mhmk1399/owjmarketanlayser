import { randomUUID } from "node:crypto";

const ORIGIN = "https://api.divar.ir";
const MAX_RESPONSE_BYTES = 128 * 1024;
const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;

const CHROME_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function baseHeaders(extra = {}) {
  return {
    "user-agent": CHROME_USER_AGENT,
    accept: "application/json, text/plain, */*",
    "accept-language": "fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7",
    "sec-ch-ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "sec-fetch-dest": "empty",
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-site",
    origin: "https://divar.ir",
    referer: "https://divar.ir/",
    "x-standard-divar-error": "true",
    ...extra,
  };
}

const cookie = (session) =>
  `did=${session.did}; cdid=${session.cdid}; city=tehran; multi-city=tehran%7C; theme=light`;

async function post(path, body, requestHeaders, fetcher) {
  let response;
  try {
    response = await fetcher(`${ORIGIN}${path}`, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
      redirect: "error",
    });
  } catch (netErr) {
    console.error(`[Divar Contact] Network error calling ${path}:`, netErr.message);
    throw new Error("DIVAR_REQUEST_FAILED");
  }

  // Read response chunks
  let data = null;
  if (response.body) {
    const reader = response.body.getReader();
    let size = 0;
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("DIVAR_RESPONSE_TOO_LARGE");
      }
      chunks.push(value);
    }
    try {
      data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      data = null;
    }
  }

  // Handle specific Divar error structures
  if (!response.ok) {
    console.warn(`[Divar Upstream Error] ${path} returned HTTP ${response.status}:`, JSON.stringify(data));

    if (String(data?.hip_action?.method || "").toUpperCase() === "CAPTCHA" || data?.code === "CAPTCHA_REQUIRED") {
      throw new Error("DIVAR_CAPTCHA_REQUIRED");
    }

    if ([401, 403].includes(response.status)) {
      throw new Error("DIVAR_ACCESS_BLOCKED");
    }

    if (response.status === 429) {
      throw new Error("DIVAR_ACCESS_BLOCKED");
    }

    if (response.status === 404) {
      return { data: null, headers: response.headers, notFound: true };
    }

    throw new Error("DIVAR_REQUEST_FAILED");
  }

  return { data, headers: response.headers };
}

function hiddenField(data, key) {
  const widgets = data?.page?.widget_list;
  if (!Array.isArray(widgets)) return null;
  const field = widgets.find(
    (widget) =>
      widget?.widget_type === "I_HIDDEN_ROW" &&
      widget?.data?.string_field?.key === key,
  )?.data?.string_field?.default;
  return typeof field === "string" && field.length <= 2048 ? field : null;
}

export async function beginDivarLogin(phone, fetcher = fetch) {
  if (!/^09\d{9}$/.test(phone)) throw new Error("INVALID_PHONE");
  const session = { did: randomUUID(), cdid: randomUUID() };

  const reqHeaders = baseHeaders({
    "content-type": "application/json",
    cookie: cookie(session),
  });

  await post(
    "/v8/auth/open-initiate-page",
    { specification: { page: 0, is_reload: false } },
    reqHeaders,
    fetcher,
  );

  const { data } = await post(
    "/v8/auth/open-initiate-page",
    {
      specification: {
        page: 1,
        data: {
          data: { phone: { str: { value: phone } } },
          online_request_response_data: {},
        },
        is_reload: false,
      },
    },
    reqHeaders,
    fetcher,
  );

  const preAuthSessionId = hiddenField(data, "pre_auth_session_id");
  const deviceId = hiddenField(data, "device_id");
  if (!preAuthSessionId || !deviceId) throw new Error("DIVAR_LOGIN_RESPONSE_INVALID");
  return { ...session, preAuthSessionId, deviceId };
}

export async function finishDivarLogin(session, code, fetcher = fetch) {
  if (
    !session?.did ||
    !session?.cdid ||
    !session?.preAuthSessionId ||
    !session?.deviceId ||
    !/^\d{4,8}$/.test(code)
  ) {
    throw new Error("INVALID_LOGIN_INPUT");
  }

  const reqHeaders = baseHeaders({
    "content-type": "application/json",
    cookie: cookie(session),
    rid: "passwordless",
    "st-auth-mode": "cookie",
  });

  const { data, headers: responseHeaders } = await post(
    "/v8/authenticate/signinup/code/consume",
    {
      preAuthSessionId: session.preAuthSessionId,
      deviceId: session.deviceId,
      userInputCode: code,
    },
    reqHeaders,
    fetcher,
  );

  if (data?.status && data.status !== "OK") throw new Error("DIVAR_LOGIN_REJECTED");

  const cookies = responseHeaders.getSetCookie?.() || [];
  const match = cookies.join("; ").match(/(?:^|;\s*)sAccessToken=([^;]+)/);
  if (!match || match[1].length > 8192) throw new Error("DIVAR_LOGIN_RESPONSE_INVALID");
  return decodeURIComponent(match[1]);
}

export function extractPhoneFromContactResponse(data) {
  if (!data || !Array.isArray(data?.widget_list)) return null;
  for (const widget of data.widget_list) {
    for (const raw of [
      widget?.data?.action?.payload?.phone_number,
      widget?.data?.action?.payload?.phone,
      widget?.data?.value,
    ]) {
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
  if (
    !TOKEN.test(listingToken) ||
    typeof accessToken !== "string" ||
    !accessToken ||
    accessToken.length > 8192 ||
    /[\r\n]/.test(accessToken)
  ) {
    throw new Error("INVALID_CONTACT_INPUT");
  }

  const authHeader = accessToken.startsWith("Basic ") ? accessToken : `Basic ${accessToken}`;

  const reqHeaders = baseHeaders({
    "content-type": "application/json",
    authorization: authHeader,
    referer: `https://divar.ir/v/${listingToken}`,
    cookie: `sAccessToken=${accessToken}; city=tehran`,
  });

  // Try Primary Endpoint: contact_info_v2
  let res;
  try {
    res = await post(
      `/v8/postcontact/web/contact_info_v2/${listingToken}`,
      {},
      reqHeaders,
      fetcher,
    );
  } catch (err) {
    if (err.message === "DIVAR_CAPTCHA_REQUIRED" || err.message === "DIVAR_ACCESS_BLOCKED") {
      throw err;
    }
    res = null;
  }

  // If Primary returned null or notFound, Try Fallback Endpoint: contact_info
  if (!res?.data) {
    try {
      res = await post(
        `/v8/postcontact/web/contact_info/${listingToken}`,
        {},
        reqHeaders,
        fetcher,
      );
    } catch (err) {
      if (err.message === "DIVAR_CAPTCHA_REQUIRED" || err.message === "DIVAR_ACCESS_BLOCKED") {
        throw err;
      }
      res = null;
    }
  }

  const data = res?.data;
  if (!data) return null;

  if (String(data?.hip_action?.method || "").toUpperCase() === "CAPTCHA") {
    throw new Error("DIVAR_CAPTCHA_REQUIRED");
  }

  return extractPhoneFromContactResponse(data);
}