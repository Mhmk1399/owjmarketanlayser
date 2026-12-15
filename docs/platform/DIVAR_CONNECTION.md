# Connect Divar from an Analytics listing

Open a Divar listing in Analytics and select **اتصال حساب دیوار** (Connect Divar). Divar handles any account phone and OTP prompts on its hosted page. After consent or cancellation, Analytics returns to the same listing. The **باز کردن آگهی در دیوار** (Open listing on Divar) link is available with or without a connection.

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

5. Route `/divar/v1/connection` and `/divar/v1/callback` to the Analytics API on the dashboard origin. For the callback, exclude query strings from reverse-proxy access logs and request traces before enabling the feature. OAuth sends the authorization code and state in the callback URL. The Analytics logger records only the route path and request metadata.

The feature ships disabled. With it disabled or unconfigured, listing pages display the Divar link and show that account connection is unavailable.

## Connection and contact behavior

- The implementation uses Divar's documented authorization-code redirect. Only `USER_ID` is requested. The server verifies the consenting account via Kenar's user-info operation and retains only a connection expiration date in the active Analytics session. No provider identifier, token, phone number, OTP, or provider response is persisted or sent to the dashboard.
- The single-use login state is stored as a digest in the initiating session for up to five minutes. Connection status expires with that session or the provider's grant lifetime, whichever comes first, with an eight-hour maximum. Reconnect starts a new consent flow. Disconnect clears local connection and pending state. Users can manage the provider-side consent in Divar.
- Kenar publishes public listing details and user information for the consenting account. The listing operation does not expose a third-party poster phone number. Analytics therefore shows contact lookup as unavailable and links to the original listing. Divar determines which contact options appear for that listing. [Listing operation](https://divar-ir.github.io/kenar-docs/openapi-doc/finder-get-post/) · [User-info scopes](https://divar-ir.github.io/kenar-docs/oauth/get_user/)
- The crawler checkout was used as a reference for the distinction between its account pool and this individual consent flow. Analytics uses neither the crawler token pool, Telegram, Android, nor the existing private Divar login and contact helpers for this integration.
- The optional fields use the existing Analytics session collection. Existing sessions remain readable and the change requires no new database collections or indexes. The existing public listing and `/internal/v1` interfaces are unaffected.

## Local verification

Run `npm test` for HTTP regressions with synthetic Web and Kenar responses. Run `npm run dashboard:build` and `node test/listingEvidence.browser.mjs` for the responsive listing UI, the Divar link on a listing with no contact data, mocked cancellation, and disconnect. Live sign-in, OTP delivery and app-specific permission grants require a registered Kenar development app and are outside the mocked checks.
