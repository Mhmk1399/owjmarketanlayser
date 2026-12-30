# Kashano production integration checklist

For the current rollout gates and migration order, use [production readiness](PRODUCTION_READINESS.md) and [Kashano release and recovery](KASHANO_RELEASE.md). The original review below documents the earlier standalone prototype.

## OwjAmlak dashboard checkpoint

The six role-filtered poster tabs are in Web under **آگهی و فایل املاک**. See [the API guide](ANALYTICS_MARKET_API_V1.md) and Web's `docs/platform/POSTER_DASHBOARD.md` for local checks. The old Vite service is retired. The entries below retain the original rollout history.

- [x] Connect the mixed pool, map, scoring workshop, binder, active files and published website posters to Web.
- [x] Share editable fields and synchronize submitted inspections with their linked files.
- [ ] Check the shared stack with real local accounts and representative records.
- [ ] Complete the production rehearsal and worker monitoring checks in [the release guide](KASHANO_RELEASE.md).

## Phase 3 · Combined catalog and personal buyer matches

Implementation is ready for local acceptance. The original review below is a planning record. Use [the worker guide](../../kashano/README.md) for current operating instructions.

- [x] Use the authenticated `/api/catalog` API to page and filter both collections. Require a saved phone and an active model score before pagination, facets and reports. Include saved Kashano records from the current feed. Use [score preparation](KASHANO_SCORE_PREPARATION.md) for older imports. Keep queued summaries, failed mappings and private details on the superadmin inspection page.
- [x] Show source badges, **کیفیت داده**, **وضعیت شماره‌های منبع** and **آگهی‌های کاشانو** only to Web superadmins. Use neutral references and same-origin images in other catalog sessions.
- [x] Replace **کاوش مناطق** with the catalog map. The 22 municipal district counts use the same search, price, category and other filters as the results. A neighborhood may belong to two districts. Unmapped listings remain visible in the full pool.
- [x] Replace **تطبیق تقاضا** with **خریداران من برای این ملک** at the bottom of the listing detail. Owj compares property facts with active central CRM cases in the current user’s scope. Consultants see their assignments, managers see their reporting branch and superadmins see all central cases. Select the best requirement per customer, require at least 70% compatibility and 70% evidence, and show up to 20 results from up to 1,000 active requirements. This comparison runs on demand and is independent of price scoring and notifications.
- [x] Add district comparisons and aggregate reports, active file counts, permanent labels beside property icons, and team-scoped scoring scenarios with required and preferred conditions.
- [x] Use the [manual Divar SIM pool](DIVAR_CONNECTION.md) for scored, personal Divar listings. Verify each SIM daily and count each lookup against its nine-attempt limit.
- [ ] Verify on the local Owj stack with a consultant, a second consultant and a superadmin. Confirm different buyer lists, source visibility, pricing in toman, district 14 filtering, saved references, thumbnails and older Divar links. Use the same Web and Analytics revisions together.
- [ ] Continue with Web binder media, refresh and publication tests, then Chat delivery, scoring eligibility, monitoring and staged production rollout. Apply the same source visibility rule to downstream messages, exports and notifications.

## Original review

The initial review covered Analytics at `42e6090` and Web at `ad13a3e` with local changes. It did not verify production capacity.

**Recommended architecture** — Run one independently restartable `analytics-kashano` Node worker alongside the API, Divar crawler and scorer. Use the same image and the existing Analytics MongoDB write path for sanitized listings. Give Kashano its own checkpoints, credentials and request budget. Web continues to own users, saves, assignments, CRM, drafts and publication. No public Kashano server or direct writes to Web collections are needed.

**Delivery order** — Start with test isolation from task 19, then implement tasks 01–07 with fixtures. Build the worker in 08–14. Ship the access and downstream controls in 15–18 before any production import. Complete the release checks in 19–23. Matching, scoring, private contacts and public publication can each stay disabled while collection runs.

## What blocks production today

| Current behavior | Practical effect |
|---|---|
| `kashano/index.js` runs five pages of 50 once, hydrates at most 100 records, disconnects and exits. `engine.js` catches cycle errors. | A restart loop can repeat the newest pages, starve older work and report success after an outage. |
| `kashano/client.js` requires unresolved `axios`. Neither Dockerfile copies the folder. `config.js` uses `MONGO_URI` with a local fallback. | A production image cannot run this worker as supplied. |
| `KashanoLead` stores a separate `kashano_leads` collection with owner, phone, unit and raw detail fields. The engine logs names and numbers. | Analytics search will miss these records. Copying whole documents would expose private data. |
| The strict Analytics model rejects top-level `source`. Web already requires `SavedMarketListing.source = "owj-market-analytics"`. | The two fields have different meanings. Replacing the Web value breaks existing lookups and unique keys. |
| A synthetic sparse lead defaulted to Tehran, apartment, sale and false amenities. Zero rent became null. A city-only match passed the quality check with a valid area and price. | A missing field can silently change the property, its eligibility or its value. |

## Proposed listing identity

Examples use synthetic identifiers. The full object is internal to Analytics.

```json
[
  { "token": "D123", "source": { "provider": "divar", "externalId": "D123" } },
  { "token": "kashano_D123", "source": { "provider": "kashano", "externalId": "D123" } }
]
```

- Every accepted record from the Kashano adapter gets `kashano`. Every record from the existing Divar adapter gets `divar`. Assign this server-side, independently of upstream labels, URL, advertiser type and extraction method.
- Keep every existing Divar token. Reserve `kashano_` after checking for collisions. Use a deterministic opaque suffix if upstream IDs are private, too long or unsafe. All tokens must satisfy `^[A-Za-z0-9_-]{1,200}$`. Reject collisions before any replacement write, in both directions.
- Keep the unique token index. Add unique `(source.provider, source.externalId)` for populated identities. Verify the Kashano ID is stable across list/detail responses and unique across the authorized feed. Treat each ad as a separate record even when two ads appear to describe the same apartment.
- Return `source.provider` only on superadmin listing responses. Keep existing Divar assignment keys stable. Use the neutral catalog key for Kashano assignments. Keep `listingOrigin`, `publicationOrigin` and manual posters unchanged.

## P0 — Before the first shared listing write

- [ ] **01 · Agree on the permitted feed and fields.** Reconcile authenticated Kashano ingestion with [the current public-data rules](../../productionrule.md). Confirm automated access, quotas, storage, staff visibility, retention, media and republication rights separately. `kashano/services/kashanoService.js` requests `sources=kashano,mine`. Exclude personal account inventory by default until its scope is confirmed. Any included rows from this adapter still carry `kashano`. If access is limited to certain staff, enforce that scope on every read or keep the feed outside the shared catalog.
- [ ] **02 · Isolate private information.** Replace raw saves and console dumps in `kashano/engine.js`, `models/KashanoLead.js` under that folder and `kashano/test.js` with an explicit field allowlist and redacted events. Exclude phones, owner names, precise private addresses, unit numbers, credentials and raw payloads from listings, snapshots, queues, errors, exports and logs. Sanitize free text and limit coordinate precision before storage. If contacts are needed, define a separate authorized, audited private workflow with its own retention policy. Do not populate Analytics `contactPhone` from Kashano.
- [ ] **03 · Establish the provider contract offline.** Make synthetic list, detail, subscription, empty, expired, malformed and rate-limit fixtures. Verify the ID precedence including `lead._id`, price units for each money field, timestamp units and ordering, active/archive signals, available advertiser evidence, image hosts and stable links against permitted samples. Reject ID mismatches and unexpected envelopes. An unknown response shape must never count as an empty successful page.
- [ ] **04 · Add identity to both writers.** Update `src/models/listing.js`, `schemas/public-listing.schema.json`, `src/collector/publicListing.js`, the cloned observation schema and JSON compatibility path. Read old versions while requiring explicit source on new writes. Preserve existing nested provenance such as `publication.source`. Guard `MongoMarketStore.upsertListing` and equivalent JSON writes against changing identity. Its current `replaceOne` matches only on token. Adding provenance alone must create no price or content change.
- [ ] **05 · Migrate safely.** Register models and indexes in `src/storage/analyticsDatabasePlan.js`. Add a resumable dry-run/apply migration with database confirmation, backup and restore check. Report missing sources, conflicting IDs, reserved-prefix collisions and synthetic records. Backfill verified legacy crawler rows as Divar without changing tokens, fingerprints or timestamps. Resolve old observation and Web snapshot provenance through a compatible read fallback. Verify counts, unique indexes, old links and a second run with zero changes. Separately offer a sanitized import of existing `kashano_leads` through the same mapper if any are worth keeping. Preserve actual observation dates and recheck availability before surfacing old test records.
- [ ] **06 · Build the Kashano mapper.** Share the safe listing builder, location resolution, validation and fingerprinting. Keep Divar parsing separate. Use the mapping below. Reject or hold invalid data with a reason and a count. Never force `personal` to pass `src/collector/listingEligibility.js`. Define a separate allowed audience for unverified inventory if needed.
- [ ] **07 · Separate all Divar operations.** Scope `reconcileLifecycle` in Mongo and JSON, `src/collector/contactEnrichmentWorker.js`, `src/api/androidCollector.mjs` refill and claim, Divar contact routes, public-detail backfills, reclassification and recovery scripts to their intended provider. Load identity from Mongo before manual refetch. Queue Kashano refresh separately or disable it until supported. Test that neither worker can modify the other's listings or send their tokens upstream.

### Mapping acceptance cases

| Kashano input | Analytics output and check |
|---|---|
| `eType`, `lead.dType` | Map explicit values to Web categories in `lib/analytics/marketCategories.ts`. Preserve sale, exchange, rent and mortgage distinctions. Hold unknown combinations. |
| `sizeSubs`, rooms, floor, floors, floorUnits, age | Populate `property` with square metres, rooms, floor, total floors, units per floor and Jalali construction year. Test Persian and Arabic digits, arrays, basement, ground floor and new builds. |
| `lead.price` | Convert confirmed units once to `pricing.currency = TOMAN`. Check total against area × unit price. Keep zero rent distinct from unknown rent. Reject invalid or implausible numbers. |
| Facilities, deed and building details | Store only supported amenities and `propertyDetails`. Missing means unknown. Sparse discovery must preserve richer details, including true flags, price and title. |
| `address.area`, `areaID`, city, coordinates | Cross-reference approved neighborhoods in `src/locations/hierarchy.js`. Never insert a Kashano area ID as a Divar partition ID. Require reliable neighborhood evidence for comparable sales. |
| `sortTime`, discovery, detail | Keep ordering, publication, last seen and last detail check distinct. A list sighting cannot refresh the detail timestamp. |
| URL and photos | Kashano currently maps neither. Allow a missing URL for Kashano across model, schemas, API, Web and scorer if no safe permalink exists. Use empty images until approved. Remove the fabricated Divar fallback in `src/scoring/cleanListings.js` for other providers. |

## P0 — Before unattended operation

- [ ] **08 · Package a dedicated worker.** Add `src/kashanoProcess.js` and `npm run start:kashano`. Move runtime code under `src/` with the correct module format or explicitly package the nested CommonJS boundary. Use existing `undici` or pin Axios and rebuild dependencies. Update `Dockerfile`, `deploy/Dockerfile.offline-overlay` and the offline image smoke check. Exclude nested secrets from the build context. Validate `MONGODB_URI`, `MONGODB_DB_NAME` and worker-only credentials at startup. Disable live collection by default.
- [ ] **09 · Persist progress and prevent overlap.** Add Kashano-specific run/checkpoint and detail-job records with unique keys, due-time indexes, renewable leases, ownership checks and retention for completed work. `src/models/crawlJob.js` is tied to Tehran area partitions and `src/models/crawlState.js` restricts the state key to `crawler`. Reuse the lease pattern without overwriting Divar state. Start with one active worker, one detail request at a time, bounded batches and a small Mongo pool.
- [ ] **10 · Make discovery resumable.** Poll the head on a completion-based schedule. Use a stable cursor if supported. Otherwise overlap offset pages, deduplicate by identity, persist a verified watermark and run a separate catch-up scan. Persist discovered work before advancing. Retry gaps instead of skipping pages. Test moving pages, equal timestamps and arrivals exceeding one cycle's limit.
- [ ] **11 · Keep details fresh.** Replace the phone-plus-area completion heuristic with separate discovery, detail success, next refresh, retry and terminal states. Refresh changed or stale listings even after first success. Prioritize new ads while reserving capacity for older work. Reset transient failure counts after success. Quarantine exhausted records for replay. Backpressure discovery when the queue grows.
- [ ] **12 · Commit through the shared store.** Use `upsertListing` for validated details and `confirmListingSeen` for sightings. Preserve first seen, richer fields and trusted enrichment. Keep history and activity in the same short transaction. Verify replica-set support. Checkpoint after commit, fence expired owners and test a crash between commit and acknowledgement. Replaying a page must produce no duplicate listing, observation or price event.
- [ ] **13 · Handle provider outages.** Keep bounded timeouts, jitter and retries. Count all attempts against provider limits. Persist cooldown on 429 and honor Retry-After. Pause and alert on 401, 403, inactive or unknown subscription status. Document credential renewal, remaining-days warnings and recovery. Avoid charging individual records for account failures. Return explicit complete, partial, blocked, failed or stopped results. Drain safely on SIGTERM.
- [ ] **14 · Reconcile only reliable coverage.** Record run IDs, coverage and failure reasons for listing evidence. Never infer removal from a capped feed, page gap, outage or failed detail. Require confirmed archive evidence or repeated misses in demonstrably complete Kashano coverage. If completeness cannot be proved, mark stale records for review. Test reappearance. Disappearance cannot mark a CRM sale.

## P1 — Before enabling staff access

- [ ] **15 · Analytics API and dashboard.** Add provider to catalog, detail, history, scenario and buyer-match projections in `src/storage/mongoMarketStore.js` and `src/api/server.js`. Add a validated provider filter, counts, facets and consistent cache/cursor keys. Verify fresh reads after a different process writes. Show provider badges in cards and details only to Web superadmins. Gate `DivarConnection`, refetch and source links in `dashboard/src/SavedListingDetailPage.jsx`. Test direct URL access and exports as well as search.
- [ ] **16 · Web integration.** Update `lib/analytics/client.ts`, the listings API route, `lib/analytics/savedListing.ts`, `models/savedMarketListing.ts`, `lib/personalListings.ts`, `lib/managedListings.ts` and `BinderPanel.tsx`. Current source links and `lib/listingPhoto.ts` are Divar-specific. Limit verified provider links to Web superadmins. Retain the provider through save, assignment, refresh and immutable `models/crawlerPublication.ts` snapshots. Preserve consultant edits, property graph, listing codes and publication channels. Keep [Web's existing review workflow](../../../owjamlak/docs/crawler-publication-workflow.md) and block publication when rights are unknown.
- [ ] **17 · Gate scoring and matches independently.** Start with catalog-only access. Explicitly exclude unapproved data from metrics, training, valuations and alerts. `src/scorerProcess.js` watches Divar completion while `src/scoring/scoringWorker.js` reads all listings. Add provider-aware selection and a durable change trigger before enabling scores. Preserve scoring's existing `source` quality metadata. Check comparable prices, duplicates and coverage separately per provider before combining. Current price scoring is apartment-sale only. Support other categories in search without implying a valuation.
- [ ] **18 · Test both buyer paths.** Analytics `src/search/buyerMatcher.js` requires scoring-ready rows. Web `lib/analytics/buyerMatchWorker.ts` independently scans general search results. Gate both, including queued notifications. Test disabled-provider behavior, old saved tokens and repeat assignments. Update both repositories' market contract fixtures and Web's synthetic integration stack with one ad per provider sharing the same raw ID.

## P0 — Production release and rollback

- [ ] **19 · Isolate tests.** Fix the existing Divar account registration/removal and private-contact diagnostics test failures. Block live provider traffic in CI, mock onboarding and keep live smoke commands explicitly opt-in. Add mapper, privacy, authorization, duplicate, migration, lease, outage and lifecycle tests to the normal test suite. Verify Web save → assign → edit → refresh → review on a disposable Mongo replica set.
- [ ] **20 · Deploy and monitor.** Add a private service to `compose.production.yaml`, local test wiring, worker-only environment example, log rotation, restart policy, resource limits and a shutdown grace period. Extend `DEPLOYMENT.md`. Track heartbeat separately from last successful poll, latest upstream record, last write, oldest pending detail, retry counts, rejected rows, subscription expiry, database latency, memory, disk and Web latency. Alert on missed polls, sustained backlog, unexpected feed collapse, access denial and schema drift. Test alert delivery and recovery with a named operator.
- [ ] **21 · Roll out in order.** Back up and rehearse restore. Deploy compatible readers, dual-provider guards and explicit Divar writers first. Run migration and index checks before enabling Kashano. Compare a bounded sample in an isolated database, then enable one production worker with staff visibility off. Verify provider separation, pricing, refresh, request volume, resource headroom and restart recovery before opening the catalog.
- [ ] **22 · Prove continuous operation.** Proposed minimum trial is 24 hours with a forced restart, followed by 72 hours under normal load. Require zero privacy leaks, cross-provider writes, duplicate identities or false removals. Check that lag recovers, new records appear within the agreed polling target, and Web/Divar stay within their measured baseline budgets. Record the results before enabling matching or scoring.
- [ ] **23 · Rehearse rollback.** Pause only Kashano, disable its visibility and downstream processing, preserve checkpoints and existing Web references, and deploy the last source-aware image. Verify Divar collection, saved links and drafts. Avoid reverting to code that can overwrite source metadata or process Kashano as Divar. Resume from the last committed checkpoint after repair.

### Suggested acceptance tests for the first deployment

| Simulate | Pass condition |
|---|---|
| Insert the same raw ID from both sources, then replay both pages | Two stable tokens, two independent histories, no duplicate creation events. A subsequent price change affects one ad only. |
| Stop the worker immediately after committing a detail and start two replicas | Only one owns the resumed work. No lost detail, duplicated change or stale-owner write. |
| Fail a middle page while new ads arrive at the head | The gap stays pending, newer ads are discovered, and no absence is recorded from incomplete coverage. |
| Expire the subscription, then restore it | One actionable alert, no repeated detail attempts during the pause, automatic or operator-controlled recovery from the checkpoint. Divar keeps running. |
| Return valid empty pages, then stop polling | Healthy empty polls advance the success timestamp. Alert after two missed scheduled polls plus the request timeout, even if the process is alive. |
| Hide a trial listing while the API and scorer are running | It stays out of search, direct reads, photos, history, aggregate counts, scoring snapshots, CRM suggestions and notifications. Existing Divar bookmarks still resolve. |
