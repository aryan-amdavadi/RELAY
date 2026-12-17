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

## Implementation and validation

Use pure TypeScript and Zod under src/domain/matching. Resolve existing workspace access, revision identity and live eligibility in src/server/matching. Reuse Phase 05 retrieval signals and include sparse publications. Store run metadata, reason codes and references, plus revision-specific shortlist keys in PostgreSQL. Re-evaluate on reads. Integrate into the confirmed requirement view and preserve the guest and supplier boundaries.

Run the fail-closed checkpoint runner with targeted Vitest groups, TypeScript and Playwright as appropriate. Final gates include frozen install, migrations and database checks, lint, typecheck, unit and integration suites, both evaluations, security tests, production build and browser restart. Use synthetic data and disabled external processing throughout.

## Buyer workflow

1. Follow [local setup](../README.md#run-locally). Use only synthetic accounts in the test environment. In a nonpersonal supplier workspace, complete onboarding, add a marketplace-visible active claim for boxes with unit boxes, minimum 10 and maximum 200, save a passport, and approve its publication on the isolated local instance. Repeat in a second synthetic workspace for comparison. The original guest demo stays separate.
2. In the buyer workspace, analyze “150 boxes in Ahmedabad under ₹45000 within 12 days”, select Optional for printing and explicitly confirm the reviewed revision. Inspect mandatory terms and use **Find suppliers**. The word “under” is strict. The separate inclusive test below uses “at most”.
3. Filter by outcome, open dimension, capability, evidence or region. Expand **Why this result?** for requested and declared values, dates, explanations and up to four questions. Compare two or three suppliers. Save one, reload, find again and filter to the shortlist. Withdraw its passport in the supplier workspace. Refresh buyer results and rerun. Use the copilot preview and explicit confirmation for any revised brief. History preserves old revision identity. Changed checks use current authorized facts.
4. The automated version uses temporary test publications, a real signed-in buyer and a real process restart. Run the browser suite below. To exercise complete synthetic prices without populating a catalog, run the offline evaluation.

## Decision contract

| Observations within one option | Outcome |
|---|---|
| At least one mandatory contradiction | CONFLICT, retaining unresolved checks |
| No mandatory failure, some mandatory unknown or empty mandatory set | NEEDS_CONFIRMATION |
| Nonempty mandatory set, every applicable check passed | COMPATIBLE on declared facts |

The same rule gives separate technical and commercial summaries. Geography, net capacity, arrival, budget and joint feasibility are commercial checks. Preferences affect ordering only. The engine evaluates coherent claims independently, preferring a compatible option, then an unresolved one, then a conflict. It never combines suppliers, facilities or configurations. An incomplete option scan cannot establish a supplier-wide conflict. Explicit workflows stop at 24 nodes. Multi-line domain inputs retain each line and check shared pools. The live intent schema cannot establish joint allocation, aggregate arrival or a joint price. Ambiguous quantities and unsupported terms require clarification. No implied rotations, GSM conversion, tax estimates, external geocoding or extrapolation from availability. The calendar helper uses a 42-day horizon, excludes closure days and never infers arrival from dispatch.

### Synthetic trace

M01 at 10:00 Asia/Kolkata on 16 December 2026 requests 150 rigid gift boxes for Ahmedabad. A single option declares rigid board, different names printed in-house on that product and delivery to the destination. The order is within 100–250 pieces with multiple one. Net capacity is 150. Arrival from 26 through 28 December meets the inclusive 28 December deadline. The comparable all-in total is 4,500,000 paise, exactly the inclusive ₹45,000 limit. All eight mandatory checks pass. Matte is optional and verification is not required. Lowering the limit to ₹44,999 produces OVER_BUDGET. Removing the total instead yields PRICE_MISSING. An explicit exclusion of individual names still conflicts when the price is missing. An unpublished match is absent entirely.

This complete price exists only in synthetic domain inputs. Live approved claims lack batch multiples, all-in prices, dated remaining units, explicit workflow links, structured arrival bounds and precise specification intervals. The public evidence label does not independently verify a production process. The current live catalog therefore cannot establish full commercial compatibility. No result is a quotation, reservation or recommendation.

## Interfaces and lifecycle

`POST /api/matching` accepts JSON with actor, org and a strict command. Start requires action `start`, requirement id, revision and current record version. Limit defaults to 50, expandable to 150 or 500. Subsequent actions `read`, `compare`, `save`, `remove` and `history` require the run UUID and same limit. Send the returned state for comparison, changes and pagination. Supply two or three distinct public refs for comparison and one for a shortlist change. Optional filters include group, dimension, capability, region, evidence, saved and sort. The response carries revision, versions, zone, instant, cap, coverage, current counts and choices, rows, comparison, next cursor, gaps and a ten-run timeline. No matching export.

The Phase 05 lexical and concept query seeds up to 25 hits. The fallback includes sparse eligible claims, ordered by stable publication ID within each retrieval tier. High-volume ties and duplicates can displace relevant candidates beyond the cap. Each selected supplier gets up to 32 claim evaluations. Decision sorting uses outcome, fewer mandatory unknowns, more preferences met and stable public reference. Name ordering is optional. Pages contain ten suppliers. The cursor binds identity, workspace, run, revision, evaluated state, versions, filters, sort and ordered references. Counts cover the evaluated pool. Filters never change verdicts.

The server rebuilds versioned projections from exact confirmed and approved snapshots. It locks current resources, rechecks selected publications and recalculates freshness, availability and proof at the injected instant. An invalidated read offers current facts with a stale notice. Unsafe pagination, comparison and mutation fail closed. Publication loss during hydration aborts the transaction. No partially completed run becomes visible. Matching responses are private and no-store. The UI must refresh to learn of changes. Previously displayed or downloaded information cannot be recalled. See [authorization](authorization.md) and [persistence](database.md).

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

## Validation and reproduction

Use the local setup with the approved package manager and installed Chromium and WebKit binaries. The commands below use generated local database configuration. Do not point the test fixtures at a production instance.

```sh
export RELAY_AI_ENABLED=false
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm db:check
RELAY_TARGET=test pnpm db:migrate
RELAY_TARGET=test pnpm db:check
RELAY_WEBKIT=1 node scripts/checkpoint.mjs node --test scripts/checkpoint.test.mjs :: pnpm lint :: pnpm typecheck :: pnpm test :: pnpm test:integration :: pnpm intelligence:eval :: pnpm test:security :: pnpm matching:eval :: pnpm build :: pnpm test:e2e
node scripts/checkpoint.mjs pnpm intelligence:bench :: pnpm matching:bench
pnpm dev --hostname 127.0.0.1
```

| Suite | Verified Phase 05 at 63d1c62 | Final Phase 06 |
|---|---:|---:|
| Unit | 156 | 206 |
| PostgreSQL integration | 55 | 66 |
| Browser | 37 | 37 |
| Total unique tests across those suites | 248 | 309 |
| Security subset, already counted | 39 + 21 | 89 + 31 |
| Phase 05 evaluation, separate | 26/26 + 12/12 | 26/26 + 12/12 |
| Checkpoint runner tests, separate | 2/2 | 2/2 |
| Matching development corpus, included in unit | — | 36/36 |

Both runs passed frozen installation, database checks, migrations, lint, strict typing and production build. No required suite failures or skips in either successful gate. Chromium included 14 desktop and 14 mobile-emulated journeys. WebKit covered nine cases. Restart was tested in both Chromium layouts. A synthetic HTTP 503 exercised browser recovery without intentionally disrupting the database. The initial checkpoint 18 run had three failures from control readiness and concurrent catalog changes. The revised suite waits for actionable controls and serializes shared catalog changes. The integration race test still forces withdrawal between retrieval and hydration. An initial scope regression also caught a mistaken capacity-unit assumption in M11. All supplied assertions were retained.

Database tests apply the full chain twice to an empty disposable database. The baseline upgraded three and five migration fixtures. Phase 06 also upgrades the eight-migration Phase 05 structure to nine migrations and 32 tables, preserving an unpublished supplier. The runner tests verify exit 37 stops execution before the sentinel and invalid jobs fail closed. Phase 05 evaluates 15 development and six holdout examples plus six scripted synthetic scenarios and retrieval checks.

### Offline matching results

M01–29 and M35–36 run through the domain evaluator. The adapter checks every mandatory dimension, including implied passes. M30–34 test the access harness separately. PostgreSQL tests exercise live withdrawal, suspension, unconfirmed and unauthorized access, stale reads, midnight proof expiry and saved results. The browser uses separate synthetic buyer and supplier fixtures. No complete-price fixture is loaded in the app.

The independent set uses one mixed-language confirmed requirement, five visible publications and two hidden controls. For the VDP discovery probe, 3/4 relevant suppliers were retrieved at K=3 (one missed), 4/4 at K=5 (none missed). The five retrieved IDs matched the exhaustive visible scan, including one irrelevant supplier. A zero-relevant set would have undefined recall and is excluded from the denominator. There were no empty sets. Pair decisions used the actual requirement retrieval pool with cap 50.

Rows are expected outcomes. Columns are predicted compatible, needs confirmation and conflict.

| Dataset and expected outcome | Compatible | Needs confirmation | Conflict |
|---|---:|---:|---:|
| Development compatible | 4 | 0 | 0 |
| Development needs confirmation | 0 | 15 | 0 |
| Development conflict | 0 | 0 | 12 |
| Held-out compatible | 0 | 0 | 0 |
| Held-out needs confirmation | 0 | 3 | 0 |
| Held-out conflict | 0 | 0 | 2 |

Across 36 commercial decisions, false compatible outcomes were 0/14 conflicts and 0/18 unresolved outcomes. All 31 expected non-pass dimensions and verdicts matched. Each of five held-out decisions contained its labeled reason. Questions covered 39/45 mandatory unknown checks (86.7%). The four-question cap leaves six additional checks visible in detail. All five harness controls and both hidden PostgreSQL controls passed. No unauthorized disclosures, silent confirmed edits or live provider calls were observed. The evaluation blocks fetch. This small synthetic corpus includes no held-out compatible example and cannot establish real-world accuracy.

## Boundaries

External AI remained disabled and no paid model usage occurred. OpenAI integration is mock-tested only. In-memory vector compatibility is separate from the PostgreSQL lexical path. No pgvector or RLS was enabled. CI definitions changed locally only. Docker runtime, hosted CI, Firefox, physical devices and assistive technology remain unverified. Production authentication, recovery, secret management, backups and restore, retention, rate limiting, private storage, malware screening, moderation and independent verification still need review. Real workload, concurrency, isolation and accessibility need independent validation before any launch.

At the Phase 06 boundary, a future consumer could receive only reauthorized references, revision identity, current reasons and open questions. Reauthorize and refresh on every future use. No inquiry, contact release, supplier outreach, commercial ranking, negotiation, allocation, order, payment or autonomous action is created.
## Phase 07 corrections

The Phase 06 results above describe the original baseline. The four-question display limit had also trimmed the underlying list. It omitted region checks for a, c, d and e and product checks for c and e. Reason codes and mapping retained them. None was unnecessary. The generator now keeps all scoped references, grouping only within buyer or supplier side, line, dimension, expected value, operator and text. The unchanged fixture now requires 45/45. The separate [Scout matrix](scout.md) explicitly records any deferral.

The seed optimization preserves eligibility and the original sparse fallback. See the [comparable timings and retrieval limits](scout-performance.md). Inquiry evidence is reviewed in a separate, private evaluation and never replaces the saved match run.

## Submitted commercial evidence

The [offer review](offer-intelligence.md) uses the shared strict or inclusive ceiling comparator and current mandatory checks. Its price ordering is separate from catalog discovery. Recheck matching explicitly appends a buyer-only decision tied to the response and policies. The original brief, match and supplier evidence stay unchanged. Exact price alone cannot clear a hard conflict or establish availability. A bounded price may prove a budget result without qualifying for ordering.
