# Phase 06 · Buyer matching

## Field contract before implementation

Match a confirmed revision to one approved passport claim at a time. Never read the private capability graph for buyer decisions. The authoritative sources are revision.snapshot with its confirmation record and the active passport.publicView. Rebuild derived projections from those sources. Conditional, stale, disputed or contradictory support needs review. A current, scoped exclusion can establish failure. Unknown mandatory fields stay in the decision.

| Buyer term and applicability | Authorized normalized observation | Failure | Unknown or limitation | Test focus |
|---|---|---|---|---|
| Product, category, construction | Explicit products and process support on this claim. Category is retrieval context. | Explicitly excluded product or scoped denial | Different text alone, inferred category, related process | M13, misleading keyword |
| Quantity and unit | min, max, unit. Whole counts, normalized measurements and documented pack conversions only | Outside firm bounds or invalid exact multiple | Missing bound, unknown range intent, unit mismatch. No published batch multiple | M08–11, range |
| Material, GSM and thickness | Exact materials and limits | Named exclusion or explicit incompatibility | Unlisted materials. No public thickness or GSM ranges. No substitution | M12, conversion |
| Dimensions, tolerance, finish, quality and color | Typed length intervals in normalized units when available. Published customization and limits only for explicit terms | Outside a firm interval or exact exclusion | Dimensions, orientation, quality and tolerances absent from current public schema | Unit and rotation |
| Printing, method, artwork, personalization and customization | Claim process, customization, personalization, execution, conditions and limits | Explicit exclusion, or outsourced-only against in-house mandate | Generic logo, missing substrate, conditions, unclear execution, unpublished artwork workflow | M14–18, M28 |
| Required and excluded processes, packaging and dependencies | One coherent public process. Typed workflow edges only in isolated inputs | Required dependency denied or unavoidable prohibited process | No public graph links, truncated or cyclic dependencies | False union and cycle |
| Destination and restrictions | Opted-in service regions and structured coverage per destination | Explicit refusal of applicable service | Factory, nearby text, withheld area or missing delivery mode | M19–20, two cities |
| Required production capacity | Scoped net quantity over agreed window. Passport only provides an optional availability label | Fresh firm upper bound below demand | No public remaining units, commitments, pools or schedule | M21–22, shared pool |
| Deadline, production, dispatch, approval and event | Civil date in buyer zone or instant with applicable arrival interval | Earliest after inclusive limit or outside strict limit | Free-text lead, dispatch alone, missing schedule, transit or straddling interval | M23–25 |
| Mandatory budget | Integer minor units, currency, buyer operator and total or per-unit basis | Comparable total or established mandatory floor exceeds ceiling | No public prices, costs, currency or all-in basis. Never derive from buyer amount | M01, M03–07, M29 |
| Verification when required | Approved scope, state and until date evaluated at read time | No technical contradiction from proof alone | Missing, revoked, stale, wrong scope or short validity | M26–27, M35–36, midnight |
| Preferences, explicit exclusions, other constraints | Same claim's exact declarations only. Preferences influence order only | Positive proof of a prohibited term being unavoidable | Unhandled or ambiguous mandatory fact preserved as an open check | M02, preference invariants |
| Multi-line scope | Separate line checks plus joint resource, budget and arrival checks | Firm shared bottleneck | Intent schema has no explicit workflow allocation or line binding | Shared capacity and unknown joint support |

## Plan and validation

Use pure TypeScript and Zod under src/domain/matching. Resolve existing workspace access, revision identity and live eligibility in src/server/matching. Reuse Phase 05 retrieval signals and include sparse publications. Store run metadata, reason codes and references, plus revision-specific shortlist keys in PostgreSQL. Re-evaluate on reads. Integrate into the confirmed requirement view and preserve the guest and supplier boundaries.

Run the fail-closed checkpoint runner with targeted Vitest groups, TypeScript and Playwright as appropriate. Final gates include frozen install, migrations and database checks, lint, typecheck, unit and integration suites, both evaluations, security tests, production build and browser restart. Use synthetic data and disabled external processing throughout.
## Offline measurements

`pnpm matching:bench` uses relay_test, PostgreSQL 14.23 (Homebrew), Node 22.18.0 on darwin x64. One connection and a rolled-back transaction with indexed temporary copies of supplier, passport, match_run and shortlist. One capability per published synthetic supplier. Every supplier prints boxes, every tenth maximum is 100 vs 200 otherwise. One selective marker and a broad digital printing query. All sets exceed the 50 supplier cap. Full service calls use a confirmed 150-box order. Three pipeline SQL calls (retrieval, one hydration batch and reference persistence), nine for start including authorization of the requirement, preferences and history. No per-supplier queries.

Each cell is first call / warm median / p95 in milliseconds. The first call and two further warmups precede 20 measured samples, nearest-rank p95. First call does not imply a cold OS or PostgreSQL cache. Pipeline persistence includes metadata hashing and repeated idempotent writes. Service measures matching inside an existing workspace transaction, excluding session establishment, network, transaction commit and rendering. Shared machine load varied. Temporary tables omit foreign keys. These are local observations, unsuitable as production forecasts or timing gates.

| Suppliers = capabilities | Query | Retrieve | Hydrate | Evaluate | Sort | Persist | Pipeline |
|---:|---|---:|---:|---:|---:|---:|---:|
| 100 | Selective | 155.718 / 22.497 / 57.582 | 48.211 / 37.387 / 195.841 | 332.694 / 96.702 / 202.032 | 4.793 / 0.267 / 0.967 | 33.676 / 20.701 / 65.023 | 575.091 / 197.532 / 399.503 |
| 100 | Broad | 59.856 / 46.783 / 61.488 | 26.394 / 30.367 / 47.521 | 92.106 / 74.329 / 152.676 | 0.156 / 0.152 / 0.667 | 17.918 / 19.950 / 49.561 | 196.431 / 178.954 / 282.885 |
| 1000 | Selective | 13.944 / 17.958 / 25.361 | 15.557 / 25.309 / 85.060 | 42.326 / 64.822 / 131.912 | 0.256 / 0.142 / 0.636 | 17.917 / 17.920 / 33.960 | 90.000 / 138.749 / 293.239 |
| 1000 | Broad | 257.702 / 205.420 / 307.231 | 18.541 / 16.388 / 31.596 | 68.203 / 34.702 / 79.154 | 0.137 / 0.119 / 0.213 | 14.225 / 13.772 / 27.584 | 358.808 / 276.466 / 430.253 |
| 10000 | Selective | 187.893 / 101.017 / 145.980 | 29.464 / 18.173 / 24.766 | 59.819 / 38.808 / 74.775 | 0.143 / 0.138 / 0.157 | 27.941 / 17.610 / 26.123 | 305.260 / 187.392 / 243.405 |
| 10000 | Broad | 1992.773 / 759.943 / 1220.021 | 12.191 / 6.419 / 8.497 | 24.507 / 12.974 / 16.884 | 0.117 / 0.073 / 0.091 | 10.210 / 6.276 / 7.762 | 2039.798 / 786.089 / 1262.104 |

| Suppliers | Full start service, boxes |
|---:|---:|
| 100 | 187.391 / 165.568 / 293.927 |
| 1000 | 303.893 / 343.029 / 632.600 |
| 10000 | 913.483 / 720.668 / 4256.375 |

EXPLAIN ANALYZE showed a repeated subquery in the initial search design. The initial run stopped before completion. At 100 rows its broad retrieval median was 452 ms. Materializing the unique seed list once and testing membership avoided repeated expansion. In the completed run the selective plan used a bitmap index scan on the copied claim GIN index at 1,000 and 10,000. Broad plans used sequential scans and a hash join. Sparse fallback still scans and sorts across eligible publications. Large catalogs, concurrent publication changes and high caps need load testing.

The separate unmodified `pnpm intelligence:bench` measured the original Phase 05 retrieval operation. Selective median / p95 at 10,000 were 4.54 / 7.65 ms with passport_claim_terms, compared with the prior recorded indexed median of 5.64 ms. Broad median / p95 were 770.42 / 2167.42 ms. This did not repeat the old unindexed 256 ms experiment. These retrieval-only timings exclude matching.
