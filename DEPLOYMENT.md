# Offline Ubuntu deployment

The API, Divar crawler, scorer and Kashano worker share an immutable image
and restart independently. The `kashano` Compose profile enables the Kashano
worker. Only the API joins the existing `web_app-network`. No Analytics port
is published on the host.

## Build and transfer

```bash
./scripts/build-offline-image.sh 20261106-split1
ssh-copy-id root@109.122.247.27
ssh root@109.122.247.27 'mkdir -p /opt/apps/analytics'
scp \
  owj-market-analytics-20261106-split1.tar.gz \
  owj-market-analytics-20261106-split1.tar.gz.sha256 \
  owj-market-analytics-20261106-split1.tar.gz.image \
  compose.production.yaml \
  root@109.122.247.27:/opt/apps/analytics/
scp scripts/load-offline-image.sh root@109.122.247.27:/opt/apps/analytics/
```

`ssh-copy-id` asks for the root password once. Never place the password in a
script, shell history, repository, or chat.

## Server configuration

Create these files directly on the server with mode `0600`:

- `/opt/apps/analytics/.env`: image tag and crawler control token, based on
  `deploy/env.deploy.example`.
- `/opt/apps/analytics/.env.production.shared`: rotated Atlas URI and bounded
  crawler settings, based on `deploy/env.production.shared.example`.
- `/opt/apps/analytics/.env.production.api` holds API credentials and the
  Kashano archive settings from `deploy/env.production.api.example`.
- `/opt/apps/analytics/.env.production.kashano` holds Kashano worker settings
  from `deploy/env.production.kashano.example` when the profile is enabled.

Generate the control token on the server:

```bash
openssl rand -hex 32
chmod 600 /opt/apps/analytics/.env*
```

Ensure Atlas allows `109.122.247.27/32` before starting the services.

## Load and start

For the collection/history release, run the additive migration from the new
image before starting the new processes (with the shared database environment):

```bash
docker compose -f compose.production.yaml run --rm --no-deps analytics-crawler npm run migrate:crawl-jobs -- --apply
```

See `COLLECTION_HISTORY.md` for the checkpoint/lease and rollback contract. Do
not start old and new crawler versions together.

```bash
cd /opt/apps/analytics
chmod +x load-offline-image.sh
./load-offline-image.sh owj-market-analytics-20261106-split1.tar.gz
docker compose -f compose.production.yaml config --quiet
docker compose -f compose.production.yaml up -d
docker compose -f compose.production.yaml ps
docker compose -f compose.production.yaml logs --since 10m
```

## Verification

```bash
docker exec owj-analytics-api node -e \
  "fetch('http://127.0.0.1:4567/health').then(r=>r.text()).then(console.log)"
docker exec owj-analytics-crawler node -e \
  "fetch('http://127.0.0.1:4568/health').then(r=>r.text()).then(console.log)"
docker stats --no-stream owj-analytics-api owj-analytics-crawler owj-analytics-scorer
docker inspect --format '{{.Name}} oom={{.State.OOMKilled}} restarts={{.RestartCount}}' \
  owj-analytics-api owj-analytics-crawler owj-analytics-scorer
```

Resource samples are emitted every minute as structured Docker logs:

```bash
docker compose -f compose.production.yaml logs --since 30m | grep 'resource.sample'
```

Do not add the Nginx route until the API health check passes. Add the API to a
dedicated authenticated subdomain where possible; do not route crawler or
scorer health/control ports through Nginx.

## OwjAmlak market API

Keep the [delegated market API](docs/platform/ANALYTICS_MARKET_API_V1.md) on the private Web network. In the public Analytics server block, deny internal paths before proxying other requests.

```nginx
location ^~ /internal/ { return 404; }
```

Set the private Web exchange and status URLs and the reverse service credential in the API-only environment file. Keep `ANALYTICS_API_ONLY=false` until the Web pages, callbacks and remaining browser actions are ready. Verify the public edge returns 404 for `/internal/v1/market/catalog`.

## Kashano

Deploy the matching Owj Web revision first. It provides the internal
`POST /api/internal/v1/analytics/customer-matches` route and checks source
visibility in Web views. Keep this route on the internal service network.
The authenticated Analytics catalog reads `listings`, `kashano_listings` and
`kashano_jobs` in the same database. Valid saved feed records become visible
when this API is deployed, even with the worker stopped. Test both a Web
superadmin and a consultant before enabling production traffic.

Point `MONGODB_URI` and `MONGODB_DB_NAME` in the worker environment at the
same Analytics replica set and database used by the API. Set
`KASHANO_ENABLED=true` on the worker. Only the worker needs the provider's
`KASHANO_AUTH_TOKEN` and `KASHANO_DEV_ID`.

Inject the same `KASHANO_PRIVATE_KEY` into the API and worker, keeping it
out of the shared environment. Preserve the existing key when upgrading.
For a new archive, generate a dedicated key with `openssl rand -hex 32`.
Leave `KASHANO_PRIVATE_DB` blank on both processes to store encrypted records
in the primary Analytics database. For a separate private database, use its
exact name on both processes and grant access on the same replica set. The
API reads records and inserts access logs. The worker writes records and
manages indexes. Omit `KASHANO_PRIVATE_RETENTION_DAYS` or set it to `0` for
permanent storage of the latest responses. Set a positive number of days on
the worker to enable expiry.

After loading the updated image and configuring Web identity, start or
refresh the API and Kashano worker.

```bash
docker compose -f compose.production.yaml --profile kashano up -d --no-deps analytics-api analytics-kashano
docker compose -f compose.production.yaml --profile kashano exec analytics-kashano npm run kashano:status
```

Sign in as a Web superadmin with `analytics:admin`. Open **آگهی‌های کاشانو**
at `/kashano`, then open a completed listing at `/kashano/:id`. Verify that
the detail page shows the contact values returned by the provider. Keep all
Kashano reads behind the existing Analytics API and Web session. To pause
collection while leaving the dashboard available, run
`docker compose -f compose.production.yaml --profile kashano stop analytics-kashano`.
See [Kashano operations](kashano/README.md) for collection limits and troubleshooting.
