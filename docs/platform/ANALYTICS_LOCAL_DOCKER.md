# Analytics local Docker integration

OwjAmlak serves the [market pool](http://owj.localhost:18088/admin#market-intelligence) and the [superadmin data quality dashboard](http://owj.localhost:18088/admin#market-quality). Web calls the private Analytics API. The old market host only redirects known bookmarks.

## Shared stack

Install the Node 24 dependencies in each checkout. From Analytics run the following against an existing Web development setup. The first command checks mounts, credentials and database targets. The launcher can start real collectors and CRM notifications according to the Web root `.env`.

```bash
bash ../owjamlak/integration/scripts/dev.sh check
npm run dev:owj
```

In a second terminal use `npm run check:market:docker` and `npm run logs:market`. Use `npm run dev:stop` to stop the stack without removing volumes. See the [API acceptance guide](ANALYTICS_MARKET_API_V1.md).

## Separate API

For a separate backend on an existing Docker network, copy `deploy/env.analytics.local.example` to `.env.analytics.local`. Configure the network and distinct Web service credentials. The example uses an existing authenticated MongoDB replica set and a separate Analytics database. Keep the optional provider workers disabled for synthetic tests.

```bash
export ANALYTICS_LOCAL_ENV_FILE=.env.analytics.local
docker compose -f compose.local.yaml config --quiet
docker compose -f compose.local.yaml up -d --build analytics-api
```

The API has no published host port. Use the private service name `analytics-api:4567` for this Compose file. The shared stack uses `analytics:4567`.

## Database workflow

Run these commands only in an isolated synthetic environment with the correct local `MONGODB_URI`. Review the plan before applying indexes and verify the backup before confirming it.

```bash
MONGODB_DB_NAME=owj_analytics npm run db:plan
MONGODB_DB_NAME=owj_analytics npm run db:init -- --confirm-database owj_analytics --backup-confirmed
MONGODB_DB_NAME=owj_analytics npm run db:seed:synthetic
MONGODB_DB_NAME=owj_analytics npm run db:seed:synthetic -- --apply --confirm-database owj_analytics
```

The seed apply refuses any database except `owj_analytics` and any host except `mongo`, localhost, or loopback. It creates only three fixed synthetic public listings and invokes no crawler.
