# Kashano listings and ingestion

Run these commands from the **Analytics repository root** using Node 24 and the root dependencies (`npm ci` on a fresh checkout). No separate Axios install is needed. The worker uses one HTTP request at a time and shares the Analytics listing and history code.

## Combined listings

Open [آگهی‌ها](http://owj.localhost:18088/admin/market/catalog) with a Web account that has catalog access. The page shows Divar and saved Kashano listings with a phone number and a valid current score. The model currently scores eligible apartment sales. For older imports see [Prepare earlier Kashano imports for scoring](../docs/platform/KASHANO_SCORE_PREPARATION.md). Open [تحلیل مناطق](http://owj.localhost:18088/admin#district-analytics) to filter by municipal district. [District 14](http://owj.localhost:18088/admin/market/catalog?region=14) is a direct example. District counts use your current filters across every page. Selecting **همهٔ مناطق** removes only the district selection.

The map uses simplified [Tehran municipal boundaries](https://github.com/Hoseinnematolahi/Iran-district-municipality-Geo-Json) from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). District assignments use the existing Divar neighborhood mapping and Kashano area directory. A multi-district neighborhood can contribute to more than one count.

On a detail page, **خریداران من برای این ملک** compares the listing to active central Owj CRM requirements. Consultants see their own assignments, supervisors and marketing managers see their reporting branch, and superadmins see all active central cases including unassigned ones. Agency accounts have catalog access only. The first percentage describes the match. The second indicates how much of the request could be evaluated. Only the Web superadmin can see source labels, provider tools, raw Kashano details, data quality and source phone status.

## Listing map and nearby stations

The pool and existing Kashano bookmarks use the same OwjAmlak detail page. The map uses an approximate Kashano point rounded to three decimal places for staff. Older records can use an audited lookup of the encrypted address when a saved point is missing. The pool list and buyer queries skip that lookup. A superadmin with private detail access can see the original pin on the map. The address table omits coordinates.

The Analytics API uses `NEXT_PUBLIC_NESHAN_MAP_KEY` to display Neshan and `NESHAN_SERVICE_KEY` to look up transit stops. A superadmin can refresh nearby stations from the detail page. Shared station distances use the approximate point. The page shows the last saved stations even when the map cannot load.

## Superadmin inspection

Sign in to OwjAmlak with a Web superadmin account. Open [آگهی‌های کاشانو](http://owj.localhost:18088/admin/market/kashano). Each saved record opens at `/admin/market/kashano/:id`, where `:id` is the provider's lead ID.

Search by neighborhood or lead ID. The list includes both queued summaries and completed listings. Open a listing for the actual contact name, phone numbers, address, description, pricing and property fields supplied by Kashano. A queued summary can have a price and area before contact information arrives. Missing information in a completed response remains unknown. Opening a page reads MongoDB without requesting another listing from the provider.

## Local OwjAmlak stack

Run `npm run dev:owj` here to start the sibling `../owjamlak` Docker stack and follow Analytics API and Web logs in this terminal. If Owj is already up, use `npm run logs:owj`. Press Ctrl+C to stop following logs. The stack stays up. Use `npm run dev:stop` to stop the stack. The market pages now run in Web on port 18088.

Opening stored listings requires no running collector. To collect new listings with live worker logs, run `npm run dev:kashano` in another terminal. Ctrl+C stops this foreground worker. This command uses your provider quota.

Set `KASHANO_OWJ_COMPOSE=true` in the ignored `kashano/.env` alongside the provider credentials, `KASHANO_PRICE_UNIT=TOMAN` and `KASHANO_ENABLED=true`. Put only `KASHANO_PRIVATE_KEY` in `kashano/.env.private`, shared by the API and worker. Keep both files readable only by the owner. Recreate the API service after first adding the key. Docker supplies the existing Owj Analytics database settings. Keep the two checkout directories adjacent.

From the Analytics repository, `npm run kashano:status` reads that database. Use `npm run kashano:health` for a quick check of the running worker. `npm run kashano:once -- --pending` requests only due queued details without advancing the list or refreshing completed posters. `npm run start:kashano` starts the long-running worker in the background with the same configuration. To stop it, run the following from the Analytics root.

```sh
docker compose -p owj-sprint2-integration --env-file ../owjamlak/.env \
  -f ../owjamlak/integration/compose.yaml -f ../owjamlak/integration/dev.compose.yaml \
  stop analytics-kashano
```

## Configure the API and worker

Use the main Analytics MongoDB replica set for both processes. Set `MONGODB_URI` and `MONGODB_DB_NAME` to the same deployment and database. The worker needs permission to create collections and indexes and perform transactions. The API needs to read the Kashano collections, insert access records and update the token collection.

| Setting | Where to configure it | Purpose |
| --- | --- | --- |
| `KASHANO_PRIVATE_KEY` | API and worker | The same 32-byte key encoded as 64 hex characters. Preserve the existing key for previously captured records. |
| `KASHANO_PRIVATE_DB` | API and worker | Leave blank for the primary Analytics database. For an existing separate private database, set its exact name in both processes. It must belong to the same MongoDB deployment. |
| `KASHANO_PRIVATE_RETENTION_DAYS` | Worker | Omit or set to `0` to keep the latest summaries and details without expiry. Set a positive number of days to enable expiry. Access logs have their own retention. |
| `KASHANO_DEV_ID` | Worker only | Device ID paired with the authorized session. |
| `KASHANO_AUTH_TOKEN` | Worker only | Optional initial token. Once a superadmin sets or revokes the token, the database setting takes precedence even across restarts. |
| `KASHANO_ENABLED` | Worker only | Set to `true` for live ingestion. |

Generate a key with `openssl rand -hex 32` only for a new archive. Store the key separately from database backups. Changing the database name or key does not migrate encrypted records. Preserve both when upgrading. Never put secrets in Vite variables, images or the repository.

For production, configure [the API environment](../deploy/env.production.api.example) and [the worker environment](../deploy/env.production.kashano.example) through protected server files or a secret manager. Refresh both services after changing configuration. See [the deployment guide](../DEPLOYMENT.md#kashano).

## Replace a Kashano session

Open [تنظیمات ← کیفیت داده](http://owj.localhost:18088/admin#market-quality) as a superadmin and choose **سیم‌کارت و توکن**. Enter a replacement token authorized for the worker’s device. The form accepts the token with or without the `Bearer` prefix. A new token stays pending until the worker checks it. An HTTP 401 or 403 from any operation marks it rejected. An expiry date is a hint from the token when available. Open **گزارش دریافت** for the most recent crawl outcomes.

The worker checks the stored revision before every request. It can resume an authentication-blocked feed within 30 seconds. A provider quota delay or an active lease still applies. Session replacement during a cycle triggers a fresh subscription check. The dashboard never displays the saved token.

Revocation deletes the encrypted token and disables local use of the environment credential. Replace the token in settings to resume. To invalidate the session at Kashano itself, use the provider’s account controls. Use the same private database and key on both processes. Dashboard-issued tokens are encrypted in `kashano_private_tokens` in the main database, or `tokens` in a separate private database.

## 1. Check without contacting Kashano

```sh
npm run test:kashano
node --import ./test/offline.mjs --test test/kashanoStatus.test.js
npm run test:kashano:mongo
```

The last command starts an isolated temporary replica set on loopback. It requires a local `mongod` binary in PATH, the Mongo binary cache, or `MONGOD_BINARY`. It ignores your configured database and simulates provider responses.

## 2. Verify two live listings without writing

The worker and preview use the same [feed filters](../src/kashano/filters.js). They request active apartments (`APARTMENT`) in the 29 selected Tehran areas, for sale or exchange (`SALE_OR_EXCHANGE`) and advance sale (`ADVANCE_SALE`). The upstream sources are `kashano,mine`, including your account's inventory. Both receive `source.provider = kashano`. Advance sales have a پیش فروش label. A normal first page uses `first=0&count=50`. Each subsequent page keeps the filters and uses an overlapping offset.

The worker retrieves `/api/map/areas` at startup and once per day of continuous operation. The [supplied area directory](areas.json) covers 158 distinct parent and child IDs. It provides fallback names during transient map failures. A blocked session or provider cooldown still stops the cycle. Kashano IDs never stand in for Divar partition IDs. The mapped neighborhood uses the official Kashano name even if there is no exact match in the Analytics hierarchy. Out-of-scope listings and unrecognized area IDs are rejected before storage.

A changed filter starts the next eligible crawl at offset zero. Older listings remain available for historical inspection. Their jobs cannot run in the current queue until rediscovered under the new query. In `npm run kashano:status`, compare `filteredListings` with `listings` (all saved Kashano listings). To inspect successfully mapped listings for the current feed, run this in the Analytics database using mongosh.

```js
const feed = db.kashano_state.findOne({_id: "feed"})
db.kashano_jobs.aggregate([
  {$match: {feedKey: feed.feedKey, saved: true, dormant: false, failure: null}},
  {$sort: {fetchedAt: -1}}, {$limit: 20},
  {$project: {token: {$concat: ["kashano_", "$_id"]}}},
  {$lookup: {from: "kashano_listings", localField: "token", foreignField: "token", as: "listing"}},
  {$unwind: "$listing"},
  {$replaceWith: "$listing"},
  {$project: {_id: 0, token: 1, title: 1, neighborhood: 1, "property.area": 1, "pricing.price": 1}}
])
```


The worker accepts paired credentials from the ignored `kashano/.env` during development. Production reads injected variables.

```sh
npm run kashano:preview
```

This explicitly contacts Kashano using the configured subscription. It checks subscription status, retrieves the area directory, checks the first filtered page and requests up to two matching details. This can consume quota. A preview with MongoDB configured reads the stored credential setting and honors revocations without writing any records. A standalone preview without Compose or MongoDB uses the credentials supplied in its own environment.

The confirmed Kashano input unit is **Toman**. Preview and ingestion both default to `TOMAN`. Compare the displayed area, category, price, deposit and rent against your account. For `MORTGAGE_RENT`, a positive deposit and zero rent indicate a full mortgage. Missing rent stays unknown.

If you see `access-denied`, check the log fields `operation` (subscription, areas, list or detail) and `httpStatus`. A 401 can occur on the listing request even after a successful subscription check. Check the authorized session and its paired device ID together. For a 403, confirm account and feed permissions with the provider. Keep tokens and device IDs out of logs and support messages.

## 3. Collect and check one batch

Once the API and worker point to the same Analytics database and the worker has `KASHANO_ENABLED=true`, run these from the repository root.

```sh
npm run kashano:once
npm run kashano:status
```

The legacy `MONGO_URI` variable is ignored. Only set `KASHANO_PRICE_UNIT=RIAL` for a separately verified rial feed on a fresh database. That override divides incoming amounts by ten. The worker refuses to switch units on an existing checkpoint.

A successful first cycle should show `status: complete`, recent `lastPollAt`, and `changed` plus `lastWriteAt` if there were valid new listings. A page may contain ads from an overlapping page, so `discovered` counts sightings. The `listings` count represents distinct saved ads. The `contacts.withName` and `contacts.withNumber` counts show how many active details had a name or phone number at their last fetch. Check `pending`, `oldestDue`, `quarantined` and `errors`. A bounded cycle can finish with future work queued. Exit code 2 from the one-shot command indicates waiting, partial, blocked or failed. Check `nextPoll` before rerunning.

## 4. Inspect the complete Kashano data privately

The worker calls `GET /api/leads/{lead._id}?rndd=...`. The list and detail can differ. The authenticated request uses the paired credentials from the environment. No request headers are archived.

In the primary Analytics database, the worker stores the latest list row in `kashano_private_summaries` and the latest verified detail in `kashano_private_details`, keyed by provider ID. Each payload is encrypted independently with AES-256-GCM. The worker uses `kashano_private_metadata` to check the key. Private reads are audited in `kashano_private_reads`. Separate private databases retain their own collection names.

The encrypted payloads preserve nested contact fields, private addresses, location, original prices, facilities, ownership flags, notes, descriptions, media URLs and additional provider fields. A new complete response replaces the old one, including any removed phone numbers. A contact is a provider-supplied contact, with no independent proof of ownership. The superadmin page requests private details only after checking the Web session and administrator scope. For a catalog photo the API reads only the stored image list from the encrypted detail, audits the request and serves the image through a same-origin URL. No private fields are returned by the photo endpoint.

For terminal inspection, run the following in a private shell. The command decrypts one stored record without contacting Kashano. It records the local OS user, time and lead ID. Avoid copying personal data into chat or logs.

```sh
npm run kashano:detail -- --latest
# Replace LEAD_ID with source.externalId or the kashano_ listing token.
npm run kashano:detail -- LEAD_ID
```

To fetch the latest detail for a specific active ID already discovered by this worker, run `npm run kashano:once -- LEAD_ID`. This contacts the provider and takes a normal cycle slot. It respects the lease, cooldown and retry limits. It leaves the page offset unchanged. Use `npm run kashano:detail -- LEAD_ID` afterwards for the stored result.

For previously fetched details, `npm run kashano:coverage` reads up to 100 archived records per run, audits those reads, and writes availability flags and counts to the corresponding jobs. Repeat while `checked` equals 100. This command does not change phone numbers or retrieve new details.

On first activation the worker brings old saved and unsupported jobs from the current filter forward in batches of up to 200 jobs per cycle. Normal request limits and retry dates still apply. Pre-existing rows have no original summary until rediscovered. The crawler can only retrieve information still returned by the provider. `captured` counts detail saves including unchanged listings. `privateOnly` counts valid responses kept privately when normalization failed. Inspect `errors` for the reason. These jobs refresh on a new revision or the regular refresh schedule. Moving offset pages can overlap or skip listings during a sweep.

## 5. Run continuously

```sh
npm run start:kashano
```

Run `npm run kashano:health` in a second terminal. The probe checks the local process, database, shared lease and age of the latest successful list poll. For a foreground worker outside Compose, check `curl http://127.0.0.1:4570/health` and `curl http://127.0.0.1:4570/ready` from the worker host. Readiness requires a completed cycle. Stop a foreground worker with Ctrl+C. In Compose the health check runs inside the container. The next poll and retry dates survive restarts. A hard crash can leave a lease for up to 120 seconds. Check that the checkpoint resumes, unchanged ads keep their first-seen date and prices create history only on change.

## Operation

- Use the `kashano` Compose profile to run the worker independently of the API, Divar crawler and scorer. See [deployment instructions](../DEPLOYMENT.md#kashano) for startup and [release checks](../docs/platform/KASHANO_RELEASE.md) for health thresholds, staged verification and recovery.
- One active lease protects the feed across replicas. Extra processes provide standby capacity. Increase page/detail budgets only after measuring quota, queue age, RAM, database latency and Web latency. Every attempt is paced. Default limits are 20 requests/minute, 3 pages of 50, up to 40 details per cycle and a 60-second pause after completion. These are configuration defaults, not verified provider limits.
- Each cycle checks the newest page and resumes a rolling offset scan with overlap. A failed page keeps its checkpoint. Heavy feed movement can still create gaps with offset pagination. Full scans repeat. Discovery slows when the backlog reaches its configured threshold. Ads unseen in the list for seven days can be marked `not-seen` on a scheduled check. No automatic sale or permanent removal inference is made.
- On 401/403 or unknown/inactive filing status, check authorization and renew the subscription or credentials. Restart with updated secrets. Respect the stored 30-minute pause and any server cooldown. Check `kashano_jobs.failure` for repeated detail errors. Exhausted jobs wait for a changed feed revision. A widespread failure or empty feed calls for inspecting the contract and suspending ingestion.
- Monitor the last successful poll, latest successful write, oldest due job, partial cycles, subscription days, restarts and resource samples. A liveness probe alone cannot establish data freshness. Logs are structured. External alert delivery still needs operator configuration.
- The worker writes `kashano_listings`, `kashano_observations`, `kashano_activities`, `kashano_jobs`, `kashano_state` and `kashano_runs`. Run summaries expire after 30 days. Monitor storage for the other collections. No old `kashano_leads` documents are imported or changed. The worker keeps private fields in the encrypted collections described above. Public listings, scores and matching do not receive private contact data.
- The existing Divar writer now sets `source.provider`. For legacy records, separately run `npm run migrate:listing-sources` with explicit Analytics `MONGODB_URI` and `MONGODB_DB_NAME` in the shell or root environment file. The default is read-only. Verify counts, check a restore, and apply with `npm run migrate:listing-sources -- --apply --backup-confirmed --confirm-database "$MONGODB_DB_NAME"` when the variable is exported. Only verified Divar URLs with matching tokens are backfilled. No historical snapshots are rewritten.
