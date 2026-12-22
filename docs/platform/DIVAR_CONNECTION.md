# Connect Divar from an Analytics listing

Open a Divar listing in Analytics and select **اتصال حساب دیوار** (Connect Divar). A popup keeps the listing open while Divar handles phone and OTP prompts. If the browser blocks the popup or lacks BroadcastChannel support, the same tab redirects to Divar. Kenar documents redirects and does not document iframe support for this flow. After consent or cancellation, Analytics returns to the same listing. The **باز کردن آگهی در دیوار** (Open listing on Divar) link is available with or without a connection.

## Configure a Kenar app

1. Contact Kenar about the use case and create a development app in its management panel. Use a Kenar test listing for provider acceptance. [Development app guide](https://divar-ir.github.io/kenar-docs/development/apps/)
2. Register the exact OAuth redirect URI `<ANALYTICS_DASHBOARD_ORIGIN>/divar/v1/callback` in the Kenar app. Use the same HTTPS origin that serves Analytics and its session cookie. Enter the callback URI without query parameters. [Kenar OAuth guide](https://divar-ir.github.io/kenar-docs/oauth/)
3. Give the app and its API key the `USER_RETRIEVE` permission for the `USER_ID` consent scope. Use the app slug as the OAuth client ID. [Kenar app management](https://divar-ir.github.io/kenar-docs/management/) · [User-info operation](https://divar-ir.github.io/kenar-docs/openapi-doc/finder-get-user/)
4. Configure the Analytics API environment. The Docker API-only environment file is `.env.production.api`. Web-backed Analytics identity must be enabled and configured.

   ```dotenv
   ANALYTICS_DIVAR_ENABLED=true
   ANALYTICS_DIVAR_CLIENT_ID=<Kenar app slug>
   ANALYTICS_DIVAR_CLIENT_SECRET=<Kenar OAuth client secret>
   ANALYTICS_DIVAR_API_KEY=<Kenar API key with USER_RETRIEVE>
   ```

5. Optionally set `ANALYTICS_DIVAR_TOKEN_KEY` in the API secret store to a dedicated random 32-byte key encoded as standard base64 (generate with `openssl rand -base64 32`). Use the same key on each API instance. Leave it empty for verification only. A malformed key disables the connection. Keep storage off unless there is an approved use for the token.
6. Route `/divar/v1/connection` and `/divar/v1/callback` to the Analytics API on the dashboard origin. For the callback, exclude query strings from reverse-proxy access logs and request traces before enabling the feature. OAuth sends the authorization code and state in the callback URL. The Analytics logger records only the route path and request metadata.

For the separate phone-and-OTP private-contact flow, set
`ANALYTICS_DIVAR_PRIVATE_CONTACT_ENABLED=true` and provide the same
`ANALYTICS_DIVAR_TOKEN_KEY`. The private-contact feature remains disabled
unless both the flag and a valid key are present. Route
`/divar/v1/private-contact`, `/login`, `/verify`, and `/contact` to the API.

The feature ships disabled. With it disabled or unconfigured, listing pages display the Divar link and show that account connection is unavailable.

## Connection and contact behavior

- The implementation uses Divar's documented authorization-code redirect. Only `USER_ID` is requested. The server verifies the consenting account via Kenar's user-info operation and records the connection expiry in the active Analytics session. With the optional key, the server also saves the opaque access token encrypted with AES-256-GCM and bound to the session digest. No refresh token is requested. No provider identifier, phone number or OTP is stored. The dashboard receives no credential. The popup sends only the outcome to the original tab, which rechecks connection status on the server.
- Successful reconnect replaces the ciphertext. Disconnect or session revocation clears it. Expired ciphertext may remain until MongoDB removes the session via its TTL index.
- Each API process permits five valid connection starts per Web user in a rolling minute, across sessions. Further attempts return HTTP 429 with Retry-After. Restarting the process resets the counter. This limits sign-in attempts only. There is no poster-number API in Analytics.
- The single-use login state is stored as a digest in the initiating session for up to five minutes. Connection status expires with that session or the provider's grant lifetime, whichever comes first, with an eight-hour maximum. Reconnect starts a new consent flow. Disconnect clears local connection and pending state. Users can manage the provider-side consent in Divar.
- Kenar publishes public listing details and user information for the consenting account. The listing operation does not expose a third-party poster phone number. The separate private-contact flow is opt-in and can perform a provider-approved contact lookup only after phone/OTP verification. Divar determines which contact options appear for that listing. [Listing operation](https://divar-ir.github.io/kenar-docs/openapi-doc/finder-get-post/) · [User-info scopes](https://divar-ir.github.io/kenar-docs/oauth/get_user/)
- The private-contact flow uses the existing `src/collector/divarPrivateContact.js`
  helpers only in the privileged API process. It stores the login pending state
  and encrypted access token in the active Analytics session, never in browser
  storage or logs. The crawler continues to use public-only requests.
- The optional fields use the existing Analytics session collection. Existing sessions remain readable and the change requires no new database collections or indexes. The existing public listing and `/internal/v1` interfaces are unaffected.

## Local verification

Run `npm test` for HTTP regressions with synthetic Web, Kenar and private-contact responses. Live phone/OTP delivery and app-specific permission grants require provider access and are outside the mocked checks.

## Kenar approval needed for poster contact

The private-contact helper requires an approved provider operation and the
appropriate viewer/poster consent requirements. Confirm those terms with
[Kenar support](https://divar-ir.github.io/kenar-docs/) before enabling the
feature. A suitable support request follows.

> آیا برای اپلیکیشن اوج راهکار رسمی برای نمایش شماره تماس آگهی‌دهنده به مشاور واردشده وجود دارد؟ درخواست فقط با کلیک مشاور روی یک آگهی مشخص انجام می‌شود و هدف دریافت گروهی شماره‌ها نیست. لطفاً در صورت امکان، مستندات سرویس، مجوزهای لازم، شرایط رضایت طرفین، سقف درخواست‌ها و ضوابط نگهداری توکن و شماره را اعلام کنید. آیا نمایش صفحه ورود دیوار در iframe مجاز و پشتیبانی‌شده است؟

Any approved contact operation needs its own server-side quota shared across API instances and sessions, enforced before each lookup. The sign-in counter cannot enforce that quota.
