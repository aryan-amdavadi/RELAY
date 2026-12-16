# Local supplier measurements

Node 22.18.0 on Darwin x86_64, native PostgreSQL 14.23, loopback test cluster. Run `RELAY_TARGET=test node --conditions=react-server --import tsx scripts/benchmark.ts` after migrating relay_test. The script verifies its target, creates synthetic rows inside a transaction, refreshes query statistics and rolls back the fixture rows.

Milliseconds per operation, median / p95 over 40 sequential samples after four warm-ups. Traversal and capacity are in memory, batched 500 times per sample. Other timings include local database calls inside a transaction, excluding authentication and HTTP. The catalog grows by the indicated number of published synthetic passports, each with eight claims. Private operations measure one fixed eight-claim organization with one daily rate. Existing test fixtures may also occupy the database.

| Operation | 10 | 100 | 1,000 |
| --- | --- | --- | --- |
| Profile | 0.70 / 0.81 | 0.64 / 0.86 | 0.63 / 1.10 |
| Capabilities | 1.04 / 1.25 | 0.99 / 1.20 | 0.92 / 1.51 |
| Search | 1.47 / 1.63 | 3.77 / 13.50 | 1.50 / 1.88 |
| Graph construction | 2.68 / 3.60 | 3.51 / 6.12 | 2.38 / 3.14 |
| Bounded walk | 0.00186 / 0.00274 | 0.00189 / 0.00281 | 0.00201 / 0.00260 |
| Remaining capacity | 0.00020 / 0.00073 | 0.00018 / 0.00051 | 0.00017 / 0.00037 |
| Passport generation | 5.38 / 6.49 | 5.25 / 9.26 | 10.35 / 13.87 |

The initial 1,000-supplier EXPLAIN ANALYZE showed a supplier scan, 1,000 matching join rows and a sort before limiting. The final plan scanned 11 passport_catalog_order entries in normalized name and ID order and used supplier_pkey for membership in the published catalog. The extra result controls pagination. Different statistics and plan selection contribute to nonmonotonic timings. The search used a common synthetic name fragment, paper, boxes and quantity 150. Sparse matches, deep pages, cold caches, concurrent load and very large individual supplier graphs are unmeasured. These are local observations only.
