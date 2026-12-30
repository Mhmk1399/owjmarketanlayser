# Kashano release and recovery

The worker collects authenticated listings in the Analytics database. OwjAmlak serves the pages under `/admin/market`. The catalog reads saved listings while collection is paused. The following rollout is a runbook. The live acceptance items remain open until an operator records the results.

## Reproduce the offline checks

Use Node 24, the root install and a local `mongod` binary. The Mongo test creates a temporary loopback replica set and uses provider fixtures. It does not use the configured production database. The health tests exercise the real CLI against a synthetic loopback server.

```sh
npm run test:kashano
node --import ./test/offline.mjs --test test/kashanoStatus.test.js
npm run test:kashano:mongo
```

These checks cover lease takeover, repeated data, private records, credential-free health probes, blocked and stale feed detection, role checks and a clean worker shutdown. Live quotas, server capacity and production availability require separate verification.

## Prepare a limited rollout

1. Keep the previous image tag and matching Compose file. Record the Analytics, Web and Chat revisions together. Load the new image using the [deployment guide](../../DEPLOYMENT.md). Keep the worker profile off during initial API and Web verification.
2. Take a consistent backup of the Analytics database and any separate private archive. Keep the existing archive key in protected storage separately. Rehearse a restore on an isolated replica set. Check the listing, job and observation counts, then verify audited decryption of a known record in a private terminal. Exclude payloads and credentials from the release record.
3. Populate protected server files from [the worker example](../../deploy/env.production.kashano.example) and [the API example](../../deploy/env.production.api.example). Keep `KASHANO_AUTH_TOKEN` and `KASHANO_DEV_ID` in the worker only. Use the same replica set, Analytics database, private database and archive key in the API and worker. Keep the key stable across restarts. Rotate previously shared provider credentials before use.
4. Confirm the provider account covers the 29-area active apartment feed, including account inventory, and set request limits within the agreed quota. Keep `KASHANO_PRICE_UNIT=TOMAN`. Begin with `KASHANO_ENABLED=false`. A small initial budget could use 2 pages, 5 details and 10 requests/minute if permitted. The worker serializes attempts and uses one active database lease. Additional processes serve as standbys.
5. Check consultant and superadmin access in Web. A consultant should see the combined pool at `/admin/market/catalog`, own buyer matches and photos. The source and raw records at `/admin/market/kashano` are for superadmins. Verify that a revoked session loses access on the next request.

Run the following on the deployment host from the Analytics service directory. The shell function preserves the deployment's Compose settings. The preview contacts Kashano, checks the subscription and area directory and samples up to two details. It consumes quota and writes no listings.

```sh
cd /opt/apps/analytics
kashano_compose() {
  docker compose -f compose.production.yaml --profile kashano "$@"
}
kashano_compose config --quiet
kashano_compose run --rm --no-deps analytics-kashano npm run kashano:preview
```

Check the returned count, mapped neighborhoods, prices and contact availability flags. For a first write, set `KASHANO_ENABLED=true` in the protected worker file. Keep other Kashano workers stopped for the one-shot trial. New normalized records in the configured production database can immediately appear in the catalog.

```sh
kashano_compose run --rm --no-deps analytics-kashano npm run kashano:once
kashano_compose run --rm --no-deps analytics-kashano npm run kashano:status
```

Review `lastPollAt`, `lastWriteAt`, changed and unchanged counts, pending work, rejected rows and errors. The one-shot command exits 2 on waiting, blocked, failed or partial work. Check `nextPoll` and the reason before continuing. For the continuous trial, run one instance.

```sh
kashano_compose up -d --no-deps analytics-kashano
kashano_compose logs -f --tail=100 analytics-kashano
```

Use Ctrl+C to leave the logs. Inspect the running container separately.

```sh
kashano_compose ps analytics-kashano
kashano_compose exec -T analytics-kashano node kashano/health.js
kashano_compose exec -T analytics-kashano npm run kashano:status
```

## Probe and alerts

From an Analytics development checkout, `npm run kashano:health` probes the worker on loopback. With `KASHANO_OWJ_COMPOSE=true` it executes the same probe inside the running integration container. It never starts collection. The probe has a 3.5-second HTTP timeout, follows no redirects and prints only fixed reason codes, flags and ages. The worker makes one indexed checkpoint read with a two-second database budget. Probes never call Kashano or scan the queue.

- Exit 0 means the loop is progressing, the shared feed has a recent successful first-page poll and the worker is running, complete or making partial progress. The separate `/ready` endpoint requires a healthy completed cycle. A new feed may report `no-poll` until the first page commits.
- Exit 1 signals an unavailable, failed, blocked, stopped or stale worker. A 120-second gap in local progress, an expired lease, a missing running heartbeat, an overdue scheduled poll by 120 seconds or a cycle in which every attempted detail failed also fails health.
- At default settings discovery is stale after 900 seconds. Slower configurations allow two paced cycles including the poll delay, page and detail budgets and two setup requests. The CLI reports the actual threshold in `staleAfterSeconds`. A successful empty page still counts as a poll. Check discovery and capture counts separately.
- Docker probes every 30 seconds with a five-second timeout, three attempts and a 150-second startup grace period. `restart: unless-stopped` restarts an exited process. An unhealthy process can remain running, so use the host monitor to alert on sustained unhealthy state and repeated restarts. Never restart in a tight loop to bypass a cooldown.
- The production container is limited to 0.5 CPU, 384 MiB memory, 224 MiB V8 old space and 64 processes. Docker keeps three local log files up to 10 MiB each. Review the minute-by-minute `resource.sample` events, Mongo latency and free disk before increasing the worker budget.
- Configure external alerts for subscription expiry (`kashano.expiry`), repeated partial cycles, an unexpected empty feed, missing captures while work is due, a growing queue or overdue age, resource pressure and failed health checks. Inspect `kashano.cycle` and superadmin `GET /api/v1/market/admin/kashano-status` for counts and timestamps. Alert delivery requires site configuration. Redact credentials and keep private records out of alerts.

## Recovery and rollback

| Signal | Operator action |
| --- | --- |
| `blocked` | Read the status and operation in the cycle log. For 401/403, renew the authorized session and paired device or check subscription access. For 429 or service cooldown, respect the stored next poll time. Recreate the worker after changing its secret file. |
| `failed`, `partial`, `details-failed`, `stale` | Inspect page rejection, schema errors, pending and oldest due counts. Discovery may pause while a full queue drains. Check that writes resume before increasing any budget. Pause on a widespread mapping error or repeated empty feed. |
| `no-progress`, `stalled`, `overdue`, `database`, `unavailable` | Check container state, logs, restart count, memory and Mongo connectivity. Resolve the cause and restart the worker. A crashed owner can hold the lease for up to 120 seconds. Preserve the lease, offsets, retry dates and request pacing records. |
| Archive key or database mismatch | Stop writes. Verify the existing database name and key in both services against the protected backup. Restore the correct configuration before restarting. Never generate a replacement key for an existing archive. |

To pause, inspect and resume after correcting configuration, run these steps separately.

```sh
kashano_compose stop analytics-kashano
kashano_compose run --rm --no-deps analytics-kashano npm run kashano:status
kashano_compose up -d --no-deps --force-recreate analytics-kashano
```

For a rollback, stop the worker and keep collection disabled until the previous image and its matching Compose file are available. Confirm that the prior version supports the current database, archive key, filter and checkpoint. Restore its image tag in the deployment file and repeat the one-shot check before resuming. If incompatible, leave collection paused and validate a forward fix or backup restore on a separate database. Coordinate API, Web and Chat rollback for a contract change. Preserve unrelated Divar data and all access logs. Stopping ingestion leaves already published data visible, so isolate affected reads separately if a bad release exposed private information.

## Outstanding live acceptance

- [ ] Verify the actual provider subscription, quotas, filter, sample prices, contact coverage and one bounded write with fresh credentials.
- [ ] Verify superadmin and consultant views, saved images, buyer matches, publication and notifications on the deployed versions.
- [ ] Rehearse the protected restore, worker rollback and external alert delivery in staging.
- [ ] During a 24-hour trial, deliberately restart the staging worker mid-cycle. Confirm lease recovery, continued scanning, stable IDs, no duplicate history and unchanged records retaining their original first-seen dates.
- [ ] Observe at least 72 hours at the intended budget. Record queue age, page coverage, contact coverage, API latency, memory, CPU, disk, restarts and provider errors. Increase limits only within quota and repeat observations after changes.
