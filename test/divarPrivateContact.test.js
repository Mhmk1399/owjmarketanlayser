import test from "node:test";
import assert from "node:assert/strict";
import { beginDivarLogin, finishDivarLogin, fetchDivarContact, extractPhoneFromContactResponse } from "../src/collector/divarPrivateContact.js";

test("login uses the entered phone and returns the session token without logging it", async () => {
  const requests = [];
  const fetcher = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith("consume")) return new Response(JSON.stringify({ status: "OK" }), { headers: { "set-cookie": "sAccessToken=example-token; Path=/; HttpOnly" } });
    return new Response(JSON.stringify({ page: { widget_list: [
      { widget_type: "I_HIDDEN_ROW", data: { string_field: { key: "pre_auth_session_id", default: "session" } } },
      { widget_type: "I_HIDDEN_ROW", data: { string_field: { key: "device_id", default: "device" } } },
    ] } }));
  };
  const session = await beginDivarLogin("09120000000", fetcher);
  assert.equal(await finishDivarLogin(session, "123456", fetcher), "example-token");
  assert.equal(requests.length, 3);
  assert.equal(JSON.parse(requests[1].options.body).specification.data.data.phone.str.value, "09120000000");
});

test("extracts normalized mobile numbers and stops on a captcha or rate limit", async () => {
  assert.equal(extractPhoneFromContactResponse({ widget_list: [{ data: { value: "+989120000000" } }] }), "09120000000");
  await assert.rejects(() => fetchDivarContact("token", "credential", async () => new Response(JSON.stringify({ hip_action: { method: "CAPTCHA" } }))), /DIVAR_CAPTCHA_REQUIRED/);
  let calls = 0;
  await assert.rejects(() => fetchDivarContact("token", "credential", async () => { calls++; return new Response("{}", { status: 429 }); }), /DIVAR_ACCESS_BLOCKED/);
  assert.equal(calls, 1);
});
