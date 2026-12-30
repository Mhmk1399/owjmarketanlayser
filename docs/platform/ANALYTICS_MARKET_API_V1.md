# OwjAmlak market API v1

OwjAmlak owns the dashboard, sign-in, CRM and assignments. Web calls Analytics through its same-origin `/api/v1/market` gateway. Analytics owns ingestion, catalog queries, price history and scoring.

## Test this checkpoint

Use Node 24 and run these commands from `owj-market-analytics`. They do not start the shared applications or use the real market database.

```bash
npm run test:market-api
npm run test:kashano:mongo
bash ../owjamlak/integration/scripts/dev.sh check
```

The first suite starts short-lived loopback servers with external fetch disabled. It checks every private route for service-only rejection, then exercises representative roles, error handling, history, status and API-only mode. The second suite starts and removes its own MongoDB replica set on loopback. It uses a local `mongod` binary from `MONGOD_BINARY`, the MongoDB binary cache or PATH. It compares both catalog APIs using synthetic listings, including district 14, matches and audited private reads. The Compose check validates local configuration.

### Optional shared Docker check

Use matching Analytics and OwjAmlak checkouts. The normal launcher uses your existing data volumes and can start the Divar auto-crawler and CRM worker. It does not launch a new Kashano worker. Keep the existing private key configuration for previously saved contacts.

In the first terminal run `npm run dev:owj`. It starts the shared stack and follows logs. In a second terminal run the following commands.

```bash
npm run check:market:docker
curl -sS -o /dev/null -w '%{http_code}\n' http://analytics.owj.localhost:18088/internal/v1/market/catalog
```

Expect three `PASS` lines. Web reaches Analytics readiness (200), an anonymous request is rejected (401), and the Web credential alone is recognized but lacks an acting account (401). This probe submits no user identity. The public proxy should return 404. Use the port printed by the launcher if it differs.

In [the dashboard](http://owj.localhost:18088/admin#district-analytics), select district 14. Open the pool and check that the filter remains selected. Open a file as a consultant and as a superadmin. Only the superadmin sees its provider. The Web repository documents all six tabs and inspection sync in `docs/platform/POSTER_DASHBOARD.md`.

Use `npm run logs:owj` to reattach. Share only redacted event names, status codes and request IDs. Local Web logs can include OTPs. Ctrl+C leaves Docker running. Run `npm run dev:stop` to stop the shared proxy, apps, workers and MongoDB while keeping the volumes.

## Private transport

Call `/internal/v1/market` only from the Web server through `OWJ_ANALYTICS_INTERNAL_BASE_URL`. Deny `/internal/` on the public proxy. This includes images. Keep the existing `/internal/v1/listings`, valuation, listing photo and buyer-search service contracts separate.

Web's CRM assignment code calls `GET /internal/v1/listings/:token/assignment-owner` directly with the Web service credential. Keep this route out of the browser gateway. Use the canonical Divar token or a neutral Kashano reference. The result contains `token` and an `owner` with a normalized mobile number and an optional name. A missing usable mobile yields `owner: null`. The lookup uses saved data only. Private Kashano reads are audited under `assignment-owner`. Deploy this Analytics route before enabling owner creation in Web. A failed private lookup interrupts a new CRM assignment so a retry can save the binder, owner and case together.

Web must verify the live session, authorize the requested action, apply its browser origin checks and construct fresh outbound headers. Never forward a browser's subject, scope, role, origin, authorization or cookies. The Web service is trusted to bind the subject and original sign-in timestamp to the session. Analytics cannot verify a session cookie held only by Web.

| Header | Server-produced value |
|---|---|
| `Authorization` | `Bearer` followed by Web's `OWJ_WEB_TO_ANALYTICS_SERVICE_TOKEN`, matching `ANALYTICS_WEB_SERVICE_TOKEN` |
| `X-Owj-Service` | `owj-web` |
| `X-Owj-Subject` | Current Web account ID, 24 lowercase hexadecimal characters |
| `X-Owj-Authorization-Established-At` | The original session issue time in UTC, e.g. `new Date(issuedAt * 1000).toISOString()` |
| `X-Correlation-ID` | Optional UUID to correlate Web and Analytics logs |

Analytics calls Web's `POST /api/internal/v1/analytics/identity/status` on every authorized request attempt. It checks the matching subject, revocation, account status and current scopes. Use a distinct reverse credential in `ANALYTICS_TO_WEB_SERVICE_TOKEN` and Web's `OWJ_ANALYTICS_TO_WEB_SERVICE_TOKEN`. Set `ANALYTICS_WEB_STATUS_URL` and `ANALYTICS_WEB_EXCHANGE_URL` to private Web URLs. The latter is also the base for customer matching.

JSON responses are uncached, with `X-Request-ID`. Errors contain only `error` and `requestId`. Expect 400 for invalid filters, 401 for a missing credential or invalid session reference, 403 for denied access, 404 for an unknown combination of path and method or an unavailable listing, 409 for conflicting operations, 415 for an unsupported body and 503 for missing configuration or unavailable dependencies. Track the returned ID. Do not retry writes automatically.

## Routes

All paths below are relative to `/internal/v1/market`. [The route table](../../src/api/marketRoutes.js) is the executable allowlist. Scopes have the prefix `analytics:`. Read includes catalog access. Web grants `operate` alongside read and reserves `admin` for superadmins.

| Scope | Method | Paths |
|---|---|---|
| catalog | GET | `/catalog`, `/catalog/districts`, `/catalog/facets`, `/catalog/:token`, `/catalog/:token/photos/:index`, `/catalog/:token/history`, `/map-config`, `/score-details/:token`, `/scoring-scenarios/options` |
| catalog | POST | `/listing-assignments/summary`, `/listing-assignments/assign` with binder access |
| read | GET | `/catalog/:token/matches`, `/dashboard`, `/locations`, `/locations/:slug`, `/scores`, `/score-analytics-data`, `/scoring-report`, `/scoring-scenarios`, `/scoring-scenarios/:id/scores`, `/listings/:token/scenario-scores`, `/listings/:token/score-history`, `/listings/:token/analysis`, `/ai/voice/status` |
| read | POST | `/ai/voice/catalog-filters`, `/ai/voice/speech` |
| operate | GET | `/health`, `/ready`, `/score-workshop-data`, `/model-versions`, `/training-runs`, `/model-drift`, `/crawl`, `/crawl-runs`, `/crawl-coverage`, `/collection-summary`, `/area-crawl-jobs/:job` |
| operate | POST | `/crawl`, `/area-crawl-jobs`, `/scoring-scenarios` |
| operate | PUT | `/scoring-scenarios/:id` |
| admin | GET | `/admin/quality`, `/admin/kashano-token`, `/admin/kashano`, `/admin/kashano/:id`, `/admin/kashano-status`, `/admin/divar-pool`, `/data-quality-data`, `/events` |
| admin | POST | `/admin/kashano-token`, `/admin/divar-pool`, `/admin/divar-pool/contact`, `/model-versions/:id/promote`, `/model-versions/rollback`, `/listings/:token/refetch`, `/listings/:token/nearby-places` |
| admin | DELETE | `/admin/divar-pool` |

### Data and limits

- `GET /catalog?status=active&region=14&minArea=60&amenity=elevator&limit=40&offset=0` uses the combined MongoDB query and returns `listings`, `total`, `offset`, `limit`, `hasMore`, `generatedAt` and `schemaVersion`. The limit is 1–40. Keep the same filters for district counts, omitting pagination and the selected region. Regions are 1–22.
- The catalog, facets and district reports require a saved contact number and a recommendation and confidence score from the active batch model. A record marked `history-only` is excluded. Kashano also requires a saved, available job in the current feed. These checks happen before the page is counted. No phone value is included in the projection.
- `GET /catalog/districts` returns `total`, `summary` and 22 `regions` with counts, averages and amenity totals. A neighborhood on a boundary can contribute to two districts. The city summary counts each file once.
- All catalog roles can select a saved scenario for the pool and map. `GET /scoring-scenarios/options` returns the visible `scenarioId` and `name` pairs. Pass the selected ID as `scenario` to both catalog queries. Reading full configurations requires `read`. Creating or editing scenarios requires `operate`, currently granted to supervisors, marketing managers, site admins and superadmins. Web provides the signed-in user and reporting scope. The superadmin sees every assignment. Older unassigned scenarios stay shared and only the superadmin can edit them.
- Use the returned token unchanged. Regular catalog results use `p_` references. Provider labels and external links are restricted to superadmins. Matches always use the authenticated Web subject and listing facts selected by Analytics.
- Superadmins can pass `provider=divar` or `provider=kashano` to `/catalog`, `/catalog/districts` and `/catalog/facets`. Omit this parameter to combine sources. Filtering happens before counts and pagination. Other roles receive HTTP 403 for provider queries. Unknown and duplicate values return HTTP 400 for superadmins.
- Catalog photos use private relative URLs with indices 0–99 and optional `?thumb=1`. Web should replace them with authenticated same-origin routes, recheck permissions and stream only approved image responses. JSON is bounded at 2 MiB for catalog responses and 8 MiB by default elsewhere. Images are bounded at 8 MiB. The existing Web search client expects JSON and has a lower limit. Give the Web market client separate binary handling, timeouts for identity plus data retrieval and explicit size limits.
- History returns `events` and `observations` from the listing's own collections. Each stream has a default limit of 50 and maximum of 100. `before` is an exclusive timestamp filter for both streams. It does not distinguish records tied at that timestamp. Prices are in toman. No raw snapshots, phone numbers or private addresses are included.
- `/admin/kashano` supports `q`, `page`, `status`, `sort`, `deal` and `missing`. The individual detail uses its external ID, decrypts saved fields and audits the acting superadmin. The status route reads the current worker checkpoint and pending queue without contacting Kashano. Inspect heartbeat, last poll, last write, next poll, active days, pending count and oldest overdue age. A running checkpoint with an expired lease is marked `stalled`.
- `GET /admin/quality` returns the combined inventory in pages of 25, summaries per provider, worker status and recent run results. Filter by `provider`, `page`, `q` and `status` (`all`, `unscored`, `no-phone`, `both`, `eligible`, `issues`, `scored` or `failed`). This superadmin view includes records outside the pool. It returns contact availability and sanitized reason codes.
- `GET /admin/kashano-token` returns session status and dates. Use `POST` with `{"action":"replace","token":"…"}` or `{"action":"revoke"}` to replace or disable the local credential. Only the worker makes provider requests.
- Superadmins manage [daily SIM verification](DIVAR_CONNECTION.md) at `/admin/divar-pool`. A separate POST to `/admin/divar-pool/contact` takes the saved Divar `listingToken` and returns only its stored phone. It makes no provider request.
- Use JSON for mutations, including an empty object for bodyless actions. `POST /crawl` takes no body. `POST /ai/voice/catalog-filters` accepts supported audio and `POST /ai/voice/speech` returns WAV. Crawl controls and individual refetches use the existing Divar workflow. The Kashano worker remains independent.

## Cutover and rollback

`ANALYTICS_API_ONLY=true` is the default. The API serves internal v1 APIs, the separately authenticated Android collector and the health and readiness probes. Legacy HTML, browser endpoints, cookie authentication, callbacks, push and the legacy SMS webhook return 404. Production startup requires MongoDB. Readiness requires configured Web credentials and identity URLs and a connected MongoDB store when enabled. Every delegated call checks the acting account.

The old development host redirects recognized page bookmarks to Web and rejects API calls. The standalone dashboard was removed. To roll back, restore matching previous Web, Analytics and proxy versions together. Changing the API flag alone cannot restore the removed UI.
