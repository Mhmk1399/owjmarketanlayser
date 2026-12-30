# Manual Divar SIM pool

## Daily operation

A Web superadmin opens [تنظیمات ← کیفیت داده](http://owj.localhost:18088/admin#market-quality) and selects «سیم‌کارت و توکن». Only use authorized agency accounts and contact access covered by your provider agreement.

1. Enter a SIM number and select **درخواست کد ورود دیوار**. For a registered SIM, choose **دریافت کد ورود** on its row.
2. Enter the SMS code manually within five minutes and choose **تأیید کد**. Codes are scoped to that number. The automatic SMS forwarding endpoint has been removed.
3. Check each row's status, usage and remaining quota. After midnight in Tehran, repeat manual verification. The worker never requests an SMS.
4. Open a scored file from the listing pool. The superadmin detail view reads the saved phone number. Opening a poster does not consume quota or start a login.

Each account has nine lookup attempts per Tehran calendar day. Empty results and failed requests count. Workers reserve a slot atomically before a provider request. An active personal Divar listing needs a score from the active batch model to enter the contact queue. A temporary listing lease prevents multiple crawlers from working on the same listing at once. A missing number waits 24 hours before another attempt. The worker pauses restricted accounts and leaves verification to the operator.

Removing a SIM clears its credentials immediately. A hidden quota record remains for up to a day plus MongoDB TTL cleanup time. Re-adding that SIM on the same day preserves its spent quota. Credentials from older automatic sessions require new manual verification.

## Configuration

- Set the same dedicated `ANALYTICS_DIVAR_TOKEN_KEY` on the Analytics API and crawler. Use a standard base64-encoded 32-byte random key. An existing installation should retain its current valid key. Treat the key as a secret and keep it out of source control, Web client configuration and logs.
- In local Docker the sibling `owjamlak/.env` supplies the variable. Run `npm run dev:owj` in Analytics after changing the environment or updating the compose file. The command starts the stack and follows logs. Use `npm run logs:owj` to reattach and `npm run dev:stop` to stop the stack.
- In production, copy `deploy/env.production.divar.example` to `.env.production.divar` and set the key there. The optional file is shared only by the API and crawler. Its value takes precedence over an old API-only entry.
- Keep `ANDROID_COLLECTOR_ENABLED` off when using this worker. The separate Android collector has its own queue. The retired Web per-listing login does not participate in this flow.
- The API creates a unique phone index and a TTL index on `divar_accounts` on registration. An administrator may pre-create these with `db.divar_accounts.createIndex({phone:1},{unique:true})` and `db.divar_accounts.createIndex({purgeAfter:1},{expireAfterSeconds:0})` when runtime database privileges are limited.
- The SIM token is encrypted at rest. The account status API omits credentials and pending challenge values. Listing contact fields are excluded from public history and catalog responses. The stored number is available through a separate authenticated superadmin request.

## Verification

Run `npm run test:market-api` for offline HTTP authorization checks and `npm run test:kashano:mongo` for isolated MongoDB checks, including overlapping workers, concurrent quota reservations and day rollover. Neither test sends an SMS or consumes a provider lookup. Live delivery and provider response format must be verified with an authorized account.
