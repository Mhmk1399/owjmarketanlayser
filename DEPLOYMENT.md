# Deploying the private Analytics services

Use the [cross-repository release checklist](docs/platform/PRODUCTION_READINESS.md) before scheduling a rollout. OwjAmlak serves the entire market dashboard. The API, Divar crawler, scorer and optional Kashano worker share an immutable Analytics image and run independently. Only the API joins the existing Web network. Keep all Analytics ports private.

## Build and transfer

Use a unique release tag for every build. The build script targets Linux amd64. Transfer the resulting archive, checksum, image reference, production Compose file and loader to the release directory using the deployment account. Keep the previous release available.

```bash
tag="$(git rev-parse --short=12 HEAD)-$(date -u +%Y%m%dT%H%M%SZ)"
bash scripts/build-offline-image.sh "$tag"
```

On the target host use the same tag and place the loader beside the archive.

```bash
bash load-offline-image.sh "owj-market-analytics-${tag}.tar.gz"
```

Build from the current lockfile. An overlay on a pre-migration image can retain old browser packages and assets.

## Configuration

Create private files on the server with mode `0600`. Keep credentials out of the image, repository, commands and logs. See the [examples](deploy/).

| File | Contents |
| --- | --- |
| `.env` | Loaded image tag, crawler control credential, Web-to-Analytics token and existing Web network name from `env.deploy.example` |
| `.env.production.shared` | Analytics replica-set URI, database, retry and request budgets |
| `.env.production.api` | Private Web exchange and status endpoints, Analytics-to-Web token, Neshan and optional AI configuration, existing Kashano archive key and database |
| `.env.production.divar` | Shared API and crawler SIM encryption key for phone enrichment |
| `.env.production.kashano` | Kashano worker connection, credentials, existing archive key and limits when the profile is enabled |

Set `OWJ_WEB_NETWORK` to the actual network created by Web Compose. For example, project `web` with network `app-network` creates `web_app-network`. Changing an existing Compose project name can select a different database volume. Keep the existing project and inspect its network first.

The production template uses the Web service `app:3000`. The shared development stack uses `web:3000`. Match both URL hosts to the actual service alias. Configure the Web runtime with `OWJ_ANALYTICS_INTERNAL_BASE_URL=http://analytics-api:4567` and the real HTTPS `OWJ_WEB_PUBLIC_ORIGIN`.

| Web setting | Matching Analytics setting |
| --- | --- |
| `OWJ_WEB_TO_ANALYTICS_SERVICE_TOKEN` | `ANALYTICS_WEB_SERVICE_TOKEN` |
| `OWJ_ANALYTICS_TO_WEB_SERVICE_TOKEN` | `ANALYTICS_TO_WEB_SERVICE_TOKEN` |

Use independent random values for each direction and for crawler control. Keep `ANALYTICS_API_ONLY=true`. No human role tokens or standalone dashboard host are needed. Allow the server to reach the intended replica set and authorize the Analytics user for its database and any configured private archive.

## Staging and startup

Validate configuration without printing secrets. Review the migration plans against the intended database with current backups in place. These commands create short-lived containers and do not start collection.

```bash
docker compose -f compose.production.yaml --profile kashano config --quiet
docker compose -f compose.production.yaml run --rm --no-deps analytics-api npm run migrate:listing-sources
docker compose -f compose.production.yaml run --rm --no-deps analytics-api npm run migrate:crawl-jobs
docker compose -f compose.production.yaml run --rm --no-deps analytics-api npm run migrate:catalog-filter-indexes
docker compose -f compose.production.yaml run --rm --no-deps analytics-api npm run migrate:buyer-search-indexes
```

Apply reviewed changes with writers stopped. Follow [collection history](COLLECTION_HISTORY.md) for crawler indexes and lease recovery. Keep old and new collectors from running together. The production crawler starts collecting when launched. Start Web and the API first, then enable workers within the approved provider budgets.

```bash
docker compose -f compose.production.yaml up -d --no-deps analytics-api
docker compose -f compose.production.yaml exec -T analytics-api node -e \
  "fetch('http://127.0.0.1:4567/ready').then(async r=>{console.log(await r.json());if(!r.ok)process.exitCode=1})"
```

Verify a real authenticated Web read through `/api/v1/market/catalog` before proceeding. Readiness checks Mongo connection state and Web credential configuration. It does not exchange an identity with Web. Public requests to `/internal/` and `/api/internal/` must return 404. Use [the market API guide](docs/platform/ANALYTICS_MARKET_API_V1.md) for the action and authorization contract.

```bash
docker compose -f compose.production.yaml up -d analytics-crawler analytics-scorer
docker compose -f compose.production.yaml ps
docker compose -f compose.production.yaml logs --since 30m | grep 'resource.sample'
```

Enable the optional Kashano worker separately following [Kashano release and recovery](docs/platform/KASHANO_RELEASE.md). Keep the original encrypted archive key and database name on both API and worker. Use the same Analytics replica set and database on both. Only the worker receives the provider token and paired device ID. Confirm TOMAN prices. Check the combined pool and superadmin data quality screen in Web. To pause Kashano without interrupting reads, use `docker compose -f compose.production.yaml --profile kashano stop analytics-kashano`.

## Rollback

Pause all affected writers, preserve checkpoints, and record image tags and migration results. Roll back matching Web, Analytics and proxy releases together. Restore a verified backup to an isolated database first if a migration makes the previous release incompatible. Confirm permissions, counts, media and contact decryption before reopening traffic. Never prune the last known working image or remove data volumes as part of a rollout.
