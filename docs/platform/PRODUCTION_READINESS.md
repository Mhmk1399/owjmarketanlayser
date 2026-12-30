# OwjAmlak and Analytics release checklist

**Hold the production rollout until the release blockers below are closed.** This is a review of the repositories, local Docker environment and isolated tests. It does not certify the configuration on a remote server. Record the Web, Chat, Analytics, proxy and database migration versions together.

## 1. Release blockers

| Work | Evidence and acceptance condition |
| --- | --- |
| Protect the existing data | Two Web database archives were tracked under `backups/restore`. Untracking preserves the working copies on this machine. Before other checkouts pull the deletion, copy any archives they need to protected storage. Review repository access and history, coordinate any history cleanup and rotate exposed credentials. Rotate the previously shared Kashano bearer token and verify its paired device. Keep the existing archive encryption key protected and recoverable. |
| Provide a transaction-capable database | Web `docker-compose.yml` starts a standalone `mongo:8.0` and overrides the app URI. The integration stack initializes `rs0`. Use a managed or authenticated replica set for production, including the actual Web connection string. Confirm a primary, transaction commit and rollback, and independent least-privilege users for Web, Chat and Analytics. Review the Chat URI too. A single replica member does not provide failover. |
| Rehearse restore and rollback | Restore Web, Analytics, private Kashano records, local `storage/uploads`, `storage/data` and any object storage into staging. Compare counts, media and contact decryption. Retain the previous images and record recovery time. Web `deploy.sh` backs up other paths, stops the stack before building, checks container names and prunes images. Replace that workflow before using it for this release. |
| Resolve the production topology | Web Compose expects `../chat` and `../chat/.env`. The development checkout uses `../chatamlak`. Confirm the actual production Chat build context, service ports and endpoints. Resolve the Docker network and both service tokens using the [deployment guide](../../DEPLOYMENT.md). Verify real Web-to-Analytics and Analytics-to-Web requests. Keep the private callbacks off the public proxy and remove any deployed legacy Analytics vhost. |
| Confirm capacity on the target host | The historical VPS inventory in `productionrule.md` lists four vCPUs and about 7.8 GiB of RAM. The four Analytics services in production Compose alone have a combined ceiling of 7,552 MiB and 4.5 CPUs with Kashano enabled. Actual consumption varies with demand. Measure simultaneous peaks with Web, Chat, MongoDB and the proxy. Budget memory, connections, disk for indexes and backups, and rotating logs. Build off-host and reduce concurrency or move workers if the shared host lacks headroom. |
| Verify the release environment | Build Web with its public origin, storage URL, Neshan map key, Chat URLs and push public key. Configure server-only Neshan, SMS, JWT, object storage, federation keys, SIM and Kashano credentials through the release environment. Disable OTP logging. Confirm all required secrets are mounted where the server expects them. Check for unavailable provider keys before enabling a feature. |
| Run pending migrations | Perform the rehearsals below on a restored copy. Schedule writer downtime for changes that require it. Record every command, count, duration and rollback step before applying it to production. |

## 2. Migration rehearsal

- Web needs the source checkout, development dependencies and the intended server environment for its migration commands. The standalone Next.js runner only contains traced runtime files. Check the existing migration state before running any write.
- Follow Web `docs/crm-data-architecture.md` and `docs/listing-flow.md`. Review the CRM hierarchy, activity, property graph and dashboard reconciliation plans. Inspect `npm run migrate:listing-flow` for conflicts and publications that would be hidden. Resolve conflicts first. After migration, require zero failures and a ready index.
- Preview `npm run migrate:listing-flow -- --sales-only`. Apply missing stages with `--apply` after reviewing counts. Repeat the preview to verify no gaps. Compare the pyramid and binder using identical team scope. A shared file should count once.
- For Analytics, review `npm run db:plan`, listing sources, catalog and buyer search indexes, job checkpoints, and any applicable legacy migration scripts. Keep [existing crawl history](../../COLLECTION_HISTORY.md). Check [Kashano score preparation](KASHANO_SCORE_PREPARATION.md) for missing scores and old filters. Reconcile collection counts and rejected listings before and after each change.
- Use backups and staging copies for all rehearsals. Never use demo reset commands on a production database.

## 3. Staging acceptance

- [ ] Build fresh deployment images for the target architecture. Run lockfile installs, both builds, lint, Mongo tests and the Web browser tests. Run Web's full synthetic platform suite in a disposable environment. Verify Chat and Web notifications, media conversion, Neshan and object storage with staging credentials.
- [ ] Check the public site on the final HTTPS origin, including canonical links, the sitemap, robots directives and real 404 responses. The current videos page fetches its list after hydration and uses video URLs for thumbnails in structured data. Verify first-render content and provide actual thumbnail images before relying on video indexing.
- [ ] Test an ordinary account, consultant, supervisor and superadmin. Confirm team scope, source masking, private contact restrictions and revoked sessions. Verify pool eligibility, saved photos, owner assignment, inspection draft and submission, automatic and manual stages and deduplicated CRM counts.
- [ ] Validate that public internal paths return 404, API readiness drops on a disconnected database, and a real delegated catalog read succeeds. Keep the Web gateway and protected worker callbacks on their intended origins.
- [ ] Confirm a single scheduled notification owner and monitor duplicate deliveries. Check SMS quotas and template IDs. Use the same SIM encryption key on API and Divar crawler. Verify manual login, the nine-lookups-per-day limit and contact enrichment. Confirm which collector owns enrichment.
- [ ] Validate the Kashano subscription and area coverage, TOMAN prices, contact capture, encrypted archive, image access, queue drain and scoring. Run the [bounded rollout and recovery checks](KASHANO_RELEASE.md) with approved provider budgets.
- [ ] Exercise restart and failover for 24 hours, then observe at least 72 hours at intended load. Record ingest lag, API latency, Mongo query time, score backlog, duplicates, missing contacts, disk, memory and restarts. Confirm alerts reach an operator for stalled collection, invalid credentials, sustained unhealthy state and failed backups.
- [ ] Rehearse stopping writers and reverting matching images. Verify previous versions against the migrated database or restore a compatible snapshot. Agree on rollback conditions before opening traffic.

## 4. Routine verification

Run from the Analytics checkout with Node 24, a local MongoDB binary and the matching sibling repos. The last check requires the local Docker stack to be running.

```bash
npm ci
npm run build
npm test
npm run test:kashano:mongo
bash ../owjamlak/integration/scripts/dev.sh check
npm run check:market:docker
```

From Web, install with `ONNXRUNTIME_NODE_INSTALL=skip npm ci` on Linux. Use `npm run lint`, `npm run build` and `npm run test:market:ui`. Supply disposable Mongo test infrastructure for the integration suites. Run upload tests with FFmpeg, FFprobe and LibRaw installed. Browser tests against the local Web dashboard use synthetic API responses. Keep live provider acceptance separate.
