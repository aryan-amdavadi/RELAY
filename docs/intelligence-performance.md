# Synthetic performance · Phase 05

Run `pnpm intelligence:bench` after migrating the test database. Node 22.18.0, Darwin x64, PostgreSQL 14.23 Homebrew. One client, three warmups, 20 measured samples, median of middle pair and nearest-rank p95. Timings in ms per operation include harness overhead. Batched CPU samples are averages, not tail estimates for individual calls. Rows roll back. The database can also contain other synthetic test records.

| Operation | Batch | Median | p95 |
|---|---:|---:|---:|
| Deterministic buyer draft |20|0.664|0.743|
| Registry lookup |100|0.0379|0.0454|
| Reconciliation, one conflict |500|0.0022|0.0029|
| Intent projection and SHA-256 |50|0.109|0.125|
| Process-local cache hit |5000|0.00024|0.00026|
| Integer estimate |5000|0.00012|0.00017|
| Reserve in existing transaction |1|1.975|2.227|

| Additional published claims | Single hit before GIN | Single hit after GIN | Broad after GIN |
|---:|---:|---:|---:|
|100|4.39 / 5.18|3.28 / 3.58|7.06 / 7.49|
|1,000|27.57 / 28.16|12.02 / 12.15|45.96 / 47.50|
|10,000|256.29 / 265.33|5.64 / 5.91|409.92 / 418.88|

One synthetic claim per new passport. The selective query uses a unique alphanumeric product name. The broad query uses digital printing on all new claims. A limit of 25 bounds the response. It does not bound work on common terms. Query planning and GIN pending lists after bulk inserts can change timings. A separate indexed selective run measured 3.60 / 3.97 at 10,000.

EXPLAIN ANALYZE at 10,000 showed sequential scans, a hash join and 10,000 per-claim aggregates before indexing. Migration 0007 adds a GIN index on string tokens in the passport claim projection. Bitmap index and heap scans fetched one passport, then an indexed supplier lookup and one aggregate. The coarse filter includes expanded terms. The same approved-revision join and field checks still apply before ordering. Private source records never participate. Measure common-term load and concurrency before wider use. No vector database, live network latency, invoice or distributed cache measurements.
