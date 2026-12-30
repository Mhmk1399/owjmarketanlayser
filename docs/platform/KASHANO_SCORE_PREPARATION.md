# Prepare earlier Kashano imports for scoring

Use this optional command once for records imported before the worker saved approximate map points and scoring preparation markers. New imports are already marked by the worker.

From the Analytics repository, start with a preview.

```sh
npm run kashano:prepare-scores -- --dry-run --limit=100
```

The command uses the configured Analytics MongoDB replica set, Kashano private database and archive key. With `KASHANO_OWJ_COMPOSE=true` it uses the usual one-off `analytics-kashano` Compose container. Keep MongoDB running. No provider request, token or SMS is needed. The preview leaves listings, jobs and scorer state unchanged. As with other private reads, opening an archive writes an audit entry.

Apply one batch, then repeat while the command reports a full batch. The default is 100 jobs. The largest batch is 1,000.

```sh
npm run kashano:prepare-scores -- --limit=1000
```

Only saved jobs in the current feed without a failure, dormancy or previous preparation marker are selected. Each active listing must match the private lead ID, capture time and approved area. A successful transaction refreshes contact availability and other coverage flags, the approved area ID, rounded coordinates, extraction coverage, listing quality and fingerprint. Existing content, prices, timestamps of actual observations and private records stay intact. The scorer watches `kashano_state.feed.lastScoringChangeAt` and processes changes on its next polling cycle.

- `checked` counts candidates examined. `prepared` counts matched records. `scoringReady` counts those passing listing quality checks. The score model and phone availability filters can reduce the visible total further.
- `unavailable` counts missing or expired archives. `skipped` counts mismatched records and missing or inactive normalized listings. The command marks these attempts so later batches can advance. Normal ingestion will process fresh captures.
- `conflicts` counts records changed concurrently. A later pass can pick them up. A decryption error stops the batch without marking the failed record. Verify the configured archive database and key before retrying.

Run the offline checks with `node --import ./test/offline.mjs --test test/kashanoPrepareScores.test.js`.
