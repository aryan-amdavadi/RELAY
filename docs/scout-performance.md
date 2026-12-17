# Scout performance · local synthetic measurements

Run `pnpm scout:bench` with native PostgreSQL running and the test target migrated. Checkpoint 28 used Node 22.18.0, Darwin x64, PostgreSQL 14.23 Homebrew, pnpm 11.18.0. The script refuses any database other than relay_test. No user records are sampled. It builds four fictional publications and a private synthetic confirmed brief. Inboxes use lightweight synthetic projections for historical records, plus a real service-created inquiry under test. The tables are temporary. Savepoints undo each sample and the surrounding transaction rolls back.

Each size uses three warm-ups and twenty timed samples. Times are median / nearest-rank p95 milliseconds. SQL counts are maximum calls per service invocation and stayed constant across sizes. Excludes transaction setup, authentication, fixture preparation, browser time and network latency outside local PostgreSQL.

| Operation | 100 | 1,000 | 10,000 | SQL calls |
|---|---:|---:|---:|---:|
| plan | 12.558 / 27.089 | 11.075 / 19.035 | 15.718 / 23.905 | 11 |
| coverage | 0.081 / 0.137 | 0.077 / 0.237 | 0.09 / 0.148 | 0 |
| approve | 12.287 / 29.709 | 10.856 / 19.054 | 16.501 / 23.228 | 13 |
| dispatch | 15.492 / 41.673 | 12.73 / 16.4 | 18.594 / 31.169 | 17 |
| supplier | 1.922 / 3.667 | 1.408 / 1.56 | 1.784 / 3.217 | 1 |
| buyer | 1.964 / 3.969 | 1.467 / 1.713 | 1.89 / 2.78 | 1 |
| history | 1.934 / 2.919 | 1.541 / 2.032 | 2.03 / 3.175 | 3 |
| submit | 3.889 / 7.95 | 3.198 / 4.168 | 3.904 / 6.083 | 8 |
| reevaluate | 13.831 / 20.042 | 11.048 / 15.511 | 18.565 / 24.824 | 11 |
| notices | 2.395 / 4.794 | 5.128 / 6.823 | 53.972 / 65.899 | 1 |

Planning includes persistence. Coverage is a pure function. The history sample reads page two after adding 42 synthetic events. Supplier and buyer lists read ten rows from page one. Notices compute an authorized total with a window aggregate before returning ten items. That count is the main observed scaling cost. The inbox and timeline indexes organize workspace, recipient and inquiry scans. The notice index covers membership and creation order. One query can still touch many rows. A future count optimization must retain live visibility checks. This run does not simulate a full delivery ledger at scale, deep search pages, WAN latency or multi-tenant load.

The integration suite exercises transaction rollback, three concurrent dispatch calls, duplicate response tokens and two different approvals racing for the last quota slot. The process restart journey checks exactly three receipts after two initial inquiries and a separately approved follow-up. These are functional concurrency tests. Throughput remains unmeasured.

## Matching comparison

The original Phase 06 report gave a 4,256.375 ms p95 on 10,000 entries. It did not reproduce during the Phase 07 baseline. Comparable Phase 07 runs used the same generated catalog, 50 evaluated candidates, three warm-ups, twenty observations and nine SQL calls for a full start. At 10,000 publications the pre-change median / p95 was approximately 350 / 355 ms and the corrected run approximately 74 / 78 ms. The first attempt to recompute text vectors per claim regressed. Reusing Phase 05 retrieval and stopping only for a provably maximal 25-way tie in the first 100 eligible entries improved broad retrieval. The selective probe’s median retrieval grew from about 16.5 to 41.8 ms. Broad retrieval fell from about 355 to 45 ms. The fallback still examines the full eligible search when the tie cannot be proved. Eight parity probes compare the original seed behavior. Evaluation, JSON hydration, sorting and persistence retain their original scope.

Independent checkpoint 28 rerun of `pnpm matching:bench` under current machine conditions. Times below use milliseconds and exclude the first three samples from median and p95.

| Publications | Full start first / median / p95 | Selective retrieval median / p95 | Broad retrieval median / p95 |
|---|---:|---:|---:|
| 100 | 72.65 / 91.27 / 321.449 | 14.622 / 24.605 | 16.359 / 27.98 |
| 1000 | 83.582 / 51.602 / 70.119 | 15.018 / 19.804 | 21.61 / 28.532 |
| 10000 | 89.915 / 90.313 / 96.274 | 57.816 / 67.615 | 57.558 / 65.325 |

EXPLAIN ANALYZE showed the passport text bitmap index on the selective 10,000-row probe. The broad plan included sequential scans and a hash join. The pipeline uses three calls across retrieval, hydration and recording. Neither the cap nor sparse fallback was reduced. The held-out pool contains four relevant labels, making three of four the ceiling at K=3. The sparse C result appears by K=5. These are local measurements, with small samples and no production SLA.
