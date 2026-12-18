# Alternative Finder

## Buyer operating guide

The Finder answers a narrow question. Given a reviewed fulfillment plan, which permitted changes pass the same requirements, how do their outcomes differ, and what still needs confirmation? Every result is advisory. The Finder has no dispatch, ordering, booking, supplier switching or payment capability.

1. From a current reviewed Coalition plan or its Simulation workspace choose **Find alternatives**. The private page at `/alternatives?brief=<id>&plan=<revision>` requires the matching buyer workspace. Choose a saved simulation in **Review source** to add its required stresses. Reopen with the same selection to restore that history.
2. Check the confirmed quantity, destination, specification, currency, budget operator, planning date and deadline. Review the participants and any existing coverage limits. Search settings can further restrict this scope. Exclude suppliers, prefer one, cap the participant count, require additional certificates and choose the permitted categories. Extra days are hypothetical and require the specification category.
3. Run **Find alternatives**. The page shows when the request is active. **Cancel search** aborts the client request, suppresses its response and records cancellation separately. Server limits and cooperative checks bound remaining work. A browser disconnect need not interrupt a synchronous calculation immediately. A timeout, changed evidence or stale save can require reopening the plan.
4. Check the search boundary before reviewing cards. A retained result can be rejected. Expand **Checks and evidence** to inspect the task quantity, publication or response fingerprint, declaration state, blockers and approvals. Targets describe what the change tries to address. Read the replay outcome to see whether it worked.
5. Shortlist up to three rows and compare them with the reviewed source. Adjust the ranking preset to rerun the same scope with different weights. Only surviving keys stay shortlisted. Recheck the chosen rows before saving. Changing search controls hides the old results until a new search.
6. Choose **Save private search** to append a revision. A review approval requires an explicitly selected proposal on the current saved revision. It records who approved exploration of that exact option. Old approvals cannot follow a different plan, simulation, actor or candidate. The original requirement remains binding. Confirm any actual specification change separately through the brief workflow.
7. For an unresolved or rejected option of up to five assignments, **Prepare unsent questions** rechecks matching and creates or reopens scoped Scout drafts. Inspect the recipient, task, quantity, evidence questions and disclosure in Scout. No other participant's offer goes into that task request. Delivery requires a separate Scout decision outside the Finder. Duplicate requests cannot reuse a delivered thread as a draft.
8. For a feasible option, **Create advisory draft** saves a structured record of the allocation and proposed edits with its source, scope and candidate key. Reopen planning to review it. The existing planner stores reviewed and archived states, so this is a private advisory record without an automatic plan edit. No commitment or capacity hold results.
9. **Download alternative JSON** and **Print comparison** request a fresh authorized export. The audit records the action. The JSON contains the search scope, engine version, permitted settings, source revision numbers, cases, shortlist, checks, changes, scores and comparisons. It substitutes supplier names for filter IDs and omits actor, organization, source documents and raw quotations. Printed records reflect the current visible comparison. Keep both private.

## Contract and evidence

The server resolves the source and all commercial data. Clients provide a brief UUID, positive plan revision, optional positive simulation revision, current scope digest and action. They cannot supply a candidate graph, a price or a feasibility verdict. The strict schema in `src/domain/alternatives/contracts.ts` defines schema 1 and engine `finder-1`. The nine categories are supplier, allocation, coalition, material, component, process, transport, schedule and specification. Invalid, empty or duplicate sets, contradictory preferred and excluded participants, unknown selectors and unsupported fields fail closed. Up to 50 exclusions and eight certificate requirements are supported. Additional certificates stay unknown until independently established.

The current brief, reviewed task graph and scoped response supply the destination, quality, product, manufacturing, transport, material, unit, currency, budget and deadline restrictions. Existing constraints remain in force. New free-form geographic or regulatory rules cannot be inferred. Unsupported required coverage blocks feasibility. Use integer minor units for money (paise for INR), whole quantities and explicit day or hour offsets.

Only current authorized publication snapshots and scoped responses enter discovery. Withdrawn, declined, inactive and off-scope records are excluded. A publication alone supplies a lead. A declared capability or proposal is a supplier assertion. The Finder distinguishes stale, missing, conditional and unconfirmed evidence. A derived plan, scheduling assumption or approval provides no independent certification.

### Optional scoped proposals

In the supplier task declaration, the optional JSON array accepts at most six alternatives. For example, a **synthetic** final task named `make` could declare

```json
[{
  "schema": 1, "kind": "transport", "from": "make", "to": "Later pickup",
  "process": "Manufacture", "validThrough": "2027-01-01",
  "approval": false, "attributes": {"quality": true},
  "duration": 1, "departures": [120, 144], "extra": 500
}]
```

Use the exact specification for material, product for component, process for process and task ID for schedule or transport. The relation applies in the supplied direction only and must match the source process. There is no name similarity, chaining or reversal. A process proposal checks material, geometry, tolerance, volume, surface, tooling, throughput, quality and certification. A negative assertion fails. Missing required fields, expired evidence, restrictions, missing setup, unmatched quantities or unknown costs prevent confirmation. Independent technical equivalence can be tested in isolation. Live supplier assertions alone never establish it.

Duration is whole days for production or final transit. Departure hours are offsets from the source planning start and apply only to transport. The extra charge is a nonnegative increment in the source currency, with null meaning open. The original quote, capacity, setup, calendars, prerequisites and final destination still apply. Split or consolidated final lots change shipment structure through allocation. A single-arrival condition still requires evidence. No live carrier data is inferred.

## How the engine decides

The pure TypeScript pipeline in `src/domain/alternatives` starts with `discover`, builds per-task menus, traverses them in `generate`, evaluates complete allocations with the coalition engine, calls the existing simulation engine and derives comparisons and ranks in `find`. The server injects the fingerprint function, scope, time and cancellation predicate. React is a consumer of that result. No language model, external lookup, random sampler or new solver dependency is involved.

| Control | Default | Ceiling or behavior |
|---|---:|---|
| Distinct candidates | 64 | 256, up to eight generation attempts per budget unit |
| Depth | 3 | 12 changes |
| Retained rows | 16 | 32, shortlist up to three |
| Participant count | 10 | 20 across the whole plan |
| Hypothetical extension | 0 days | 30 extra days within the 365-day model |
| Replay work | deterministic | 512 runs including the source, stress cases and first-task shocks |

Discovery respects upstream publication and task caps. It rejects pools over 1,000, favors current declarations, and considers at most 24 offers per task. A split-enabled stage can sample up to 16 distinct-supplier pairs or allocations at quoted quantities, midpoint, capacity, minimum and maximum boundaries. Lot, yield, minimum, maximum, quantity, split consent, custody, shared resources and quote scope are checked again. New suppliers need the appropriate supplier or coalition permission. Participant replacement, pair allocation and consolidation change the dependency edges while retaining the required task graph.

Breadth-first traversal combines stage replacements, one proposal per assignment and a deadline proposal. A monotonic next-change index prevents cycles. Canonical sorted identities deduplicate configurations. SHA-256 keys include engine, source stamp and change. The optional positive 32-bit seed is recorded but unused by deterministic enumeration. Read coverage as follows.

- **EXHAUSTIVE** means the defined menu finished within scope.
- **BOUNDED** flags upstream, menu, depth or display truncation.
- **EXHAUSTED** flags a generation, candidate or simulation budget stop. Evaluated rows remain advisory.
- **CANCELLED** retains no candidate selection. A search without a feasible row offers no winner.

The solver cannot establish global optimality. Increasing the candidate budget cannot supply absent evidence. If the search is empty, review eligible declarations and permitted categories. If all rows fail, inspect mandatory conflicts before requesting clarification.

### Replay and explanation

The Finder diagnoses supply concentration, shortages, missed pickups, waits, schedule or cost issues and unresolved assumptions on the source and its selected stresses. The category mapping explains which problems a candidate targets. It does not certify resolution. The solver rebuilds each complete plan, including calendar constraints for proposed durations, then projects it through Phase 10. Original quantity, destination, budget and deadline stay binding. The extension panel shows a separate hypothetical timing test.

Each required saved scenario is replayed against the original. For a modified plan, task-specific edits require an unambiguous stage, kind and quantity mapping. Ambiguous split, changed pickup semantics or shared-resource edits can remain unmapped. A failed or invalid run blocks eligibility. Incomplete or unmapped results stay unresolved. Use the Simulation workspace to construct repeatable stress cases. The Finder compares those cases and separately delays the first root by 24 hours to show sensitivity. It never assumes equivalent disruptions across unrelated equipment.

The report captures signed changes in cost bounds, completion hours, usable units, waits and issue counts. It identifies supplier and lot movements, dependency additions and removals, critical paths, pickups and approval requirements. Unknown endpoints stay open. **REJECTED** takes precedence over every other outcome. **APPROVAL** can coexist with unknown checks. **CONDITIONAL** means required evidence remains unresolved. Only **FEASIBLE** rows with complete ranking inputs receive points.

### Ranking

All dimensions minimize. A row dominates another if it is no worse on every dimension and strictly better on one. Nondominated rows come first. For each dimension, points equal `100 × weight / total weight × (maximum − value) / (maximum − minimum)` across eligible evaluated rows. A constant dimension contributes zero. Within each group sort by descending total, then by stable key. Dominance considers all eight dimensions even when a preference sets a weight to zero. Weights are integers from zero through 100 with a positive total.

| Objective | Balanced weight | Measurement |
|---|---:|---|
| Cost | 30 | Upper cost in minor units |
| Delivery | 30 | Upper arrival time in hours |
| Change | 10 | Changed participants, added and removed edges, added coordination, changed stages, proposals, extension, approvals and moved task units divided by order quantity |
| Exposure | 10 | Largest supplier share of task units plus saturated pools, repeated known equipment references and a flag for slack of 24 hours or less |
| Suppliers | 5 | Distinct participants |
| Transfers | 5 | Remote handoffs |
| Robustness | 5 | Zero for a within-model one-day shock, one otherwise |
| Preferred | 5 | One when a preferred supplier was requested and absent |

Minimum change, cost, delivery, exposure and robustness presets isolate a single objective. Quantity and evidence are gates. A score is a relative heuristic within this set. Shares use task units across stages. Missing machine IDs are counted separately. Common carrier ownership, correlated failures and real-world reliability remain unknown. No score represents a probability or an independently verified guarantee.

## Security and revision lifecycle

The page and `POST /api/alternatives` use the existing private workspace. Same-origin, session, actor and organization checks precede the API operation. The server reloads brief authority, plan head, simulation signature and authorized evidence on each operation. Search, save, export, approvals and drafts require edit authorization. Revalidation occurs inside the workspace transaction. Errors omit private payloads. Replies use private no-store caching. Requests require a declared length up to 32,000 bytes. Responses over 1,500,000 bytes are refused. The service uses an eight-second cooperative deadline.

Migration `src/server/db/migrations/0013_alternatives.sql` adds `alternative_run` with a composite plan foreign key and cascading deletion. History is keyed by organization, brief revision, plan revision and actor. It appends an action, configuration, stamp, parent number, result keys, statuses, scores, shortlist, scoped references and digest. No stored results can be used as fresh facts. Restoration replays the same versioned settings and compares signatures. If pins, permissions or evidence change, reopen the source. Only matching entries from the latest 30 actor revisions for the plan are offered. A matching latest request can be retried idempotently. A stale parent or changed payload fails. The history is an application-level append-only record subject to source deletion.

Tests exercise foreign buyer and supplier denial, withdrawn access, stale plan and simulation references, forged options and approvals, private exports, recipient isolation, rollback, duplicate requests and concurrent edits. The browser checks denial of the buyer page from a supplier session. Structured validation rejects unsupported fields, invalid weights and control or markup characters in proposals. Rendering treats text as data. Authorization precedes disclosure. These tests provide no statistical timing-channel guarantee. Sensitive authorized exports remain the buyer's responsibility after download.

## Representative synthetic results

The numbered cases below correspond to the independently asserted fixtures in `scripts/alternatives-eval.ts`. Some exercise the compatibility or replay boundary directly. PostgreSQL and production browser journeys exercise the protected application separately.

| Cases | Observation |
|---|---|
| 1–3, 5–8 | A 150-unit source completed in 120 hours. A compatible replacement moved all 150 units. Capacity 149 failed, missing capacity was conditional, stale evidence was unranked and the foreign option was invisible. With only 10 units of capacity and no other supplier, there was no feasible alternative. |
| 9–11 | Two 75-unit declarations delivered 150 usable units. Reusing the same constrained equipment eliminated feasibility. Minimum order 151 failed. |
| 4, 12–18 | A synthetic verified direct material relation passed. Reversal, certification failure or material mismatch failed. An approval flag required review. A verified process passed, a tolerance conflict failed and sparse process evidence stayed conditional. |
| 19–21 | From a 336-hour arrival, a 216-hour departure with two days in transit produced 264 hours. A 312-hour departure produced 360. A 13-day production proposal violated the binding window. |
| 22–25 | A coalition substitution introduced one dependency and restored feasibility. Refusal of inbound work blocked the affected path. With two incompatible source steps, exactly one feasible result changed both. An available single-step recovery carried less change burden than replacing both stages. |
| 26–32 | Cheap failed quality and fast unknown quality stayed unranked. In a cost/time comparison, (90, 5) and (100, 4) traded places under preference changes. (110, 6) was dominated. Equal points retained stable order. |
| 33–38 | Rejection of one unit blocked fulfillment. A one-day delay broke the tight five-day plan. A one-candidate budget exhausted the two-stage search. Cancellation yielded no retained choice. Identical inputs reproduced the report digest. |
| 39–48 | A changed plan head and removed evidence prevented reuse. Other actors could neither read nor export. A two-day extension required separate review. An approval could not move to a four-day proposal. The draft remained undelivered and the original source was preserved. |
| 49–52 | Excessive work and malformed source input failed. Unknown fit remained unscored. Empty scope provided guidance on permitted categories and eligible declarations. |

Additional invariants cover 32 split demands, preservation of unrelated calendar conflicts and unknown equipment IDs. The protected coalition response test exercises a feasible schedule that adds 24 hours. Handoff, retry and restoration produced one advisory revision and left source plan revision 2 intact. Browser tests exercise the blocked handoff path. The positive path was verified through PostgreSQL and the service layer.

## Local validation

The Phase 10 handoff at `8db2c3b` matched the previous 26 commits and 91 recorded events. The starting non-browser rerun passed 286 unit and 113 integration cases. The prior 39 browser results came from the Phase 10 report. This phase ran the whole browser suite after implementation.

The integrated gate on `aaa76e9` completed in 595.28 seconds. Frozen installation, two fail-closed harness tests, lint, strict TypeScript and the production build passed. The test PostgreSQL target passed connectivity, migration and post-migration checks. A fresh disposable installation applied migrations twice and verified 14 migration records and 43 public tables. Eight upgrades started at migration counts 3, 5, 8, 9, 10, 11, 12 and 13. Tests covered legacy records, parent integrity, uniqueness, rollback and deletion.

| Suite | Passed |
|---|---:|
| Unit, including invariant tests | 310 |
| PostgreSQL integration | 120 |
| Browser project executions | 39 |
| **Distinct regression executions** | **469** |
| Security subset, already counted | 193 + 80 = 273 |
| Finder scenarios | 52/52 |
| Finder field assertions | 65/65 |

The final integrated gate had zero failures and zero observed skips. Browser counts include project variants. They include the four extended restart journeys. No benchmark samples, evaluation assertions, repeated gates, security reruns or checkpoint harness tests were added to the regression total.

- Intelligence passed 26 development checks and 12 holdouts.
- Matching covered 45 of 45 required questions. Scout covered, generated and mapped all 28 open gaps.
- Offers passed 52 supplied cases, eight comparison groups and ten holdouts.
- Coalition passed 40 cases including five PostgreSQL cases.
- Simulation passed 52 individual cases and six weighted groups with 356 field assertions.
- Finder passed its versioned synthetic suite with zero evaluator fetches.

The initial baseline stopped at the unavailable test database. Only the isolated cluster was started and the baseline reran. Checkpoint 24 stopped on the framework navigation lint rule and passed after switching to App Router navigation. Corrective checkpoint 30a distinguished missing equipment, rechecked all calendars, compared changed routes, hid unapplied settings and added positive handoff coverage. The separate machine-readable ledger retains each gate attempt and commit.

## Performance evidence

Local synthetic workloads ran serially on macOS x64, Intel Core i5-8279U at 2.40 GHz, eight logical CPUs, 8 GiB RAM, Node 22.18.0 and PostgreSQL 14.23. Times are elapsed milliseconds. Finder samples exclude two warmups and use 20 calls, the midpoint of the middle two samples and nearest-rank p95. Heap is the largest positive before/after change in bytes, including warmups. Garbage collection affects it. It cannot measure peak resident memory.

The numbered workloads use 10, 100 or 1,000 synthetic suppliers for one 150-unit task. Depth is two, budget 24, retention 12. Pool measures in-memory discovery and parsing. Generation includes discovery. Checks evaluate all generated plans and simulation separately replays prebuilt inputs. Ranking isolates the retained set. Finder includes the full domain pipeline, hashing, diagnostic shocks and explanation. These samples overlap and must not be added. Workspace measures the authorized service and database round trip for a two-day review, excluding HTTP and rendering.

| Workload | Median ms | p95 ms | Heap bytes | Evaluated / kept / replays / stop |
|---|---:|---:|---:|---|
| pool10 | 0.859 | 1.204 | 485456 | — |
| generate10 | 1.011 | 1.399 | 411080 | — |
| checks10 | 5.379 | 8.144 | 1235744 | — |
| simulation10 | 13.449 | 19.541 | 3035552 | — |
| rank10 | 0.084 | 0.174 | 68264 | Ranked 9 |
| finder10 | 36.367 | 42.801 | 8547448 | 9 / 9 / 20 / EXHAUSTIVE |
| pool100 | 7.66 | 11.905 | 3515192 | — |
| generate100 | 5.001 | 6.18 | 3536456 | — |
| checks100 | 10.613 | 13.767 | 3022960 | — |
| simulation100 | 29.729 | 34.105 | 7296808 | — |
| rank100 | 0.074 | 0.137 | 54008 | Ranked 12 |
| finder100 | 85.738 | 113.94 | 8413536 | 23 / 12 / 48 / BOUNDED |
| pool1000 | 49.181 | 53.995 | 17539896 | — |
| generate1000 | 50.27 | 53.398 | 17514112 | — |
| checks1000 | 9.795 | 12.575 | 2890824 | — |
| simulation1000 | 28.016 | 34.031 | 7295160 | — |
| rank1000 | 0.127 | 0.331 | 58976 | Ranked 12 |
| finder1000 | 126.166 | 141.441 | 8307656 | 23 / 12 / 48 / BOUNDED |
| mixed | 459.281 | 481.326 | 25673448 | 48 / 16 / 196 / EXHAUSTED |
| cancel | 1.716 | 2.225 | 606168 | — |
| workspace | 168.689 | 178.995 | 10189192 | — |

Mixed uses two dependent stages with four scoped options, material, process and schedule proposals, splits, two stress cases, depth three and a 48-candidate budget. Cancellation stops at the twelfth predicate check and verifies zero retained rows. The benchmark also asserts truncation and presence of allocation and proposal choices. The cost of validating the larger input pool increases while the 24-offer stage menu caps replay work.

### Comparable Phase 10 workloads

Each cell gives median / p95 milliseconds. Both new runs used the existing benchmark scripts. Simulation used two warmups and 20 samples except the 1,000-case batch with seven measured samples, whose p95 equals the maximum. The protected eight-case path includes authorization, history and revalidation. Offer tests used three warmups and 20 samples over synthetic PostgreSQL tables at 100, 1,000 and 10,000 rows. The table shows the largest size. Compare3 selects three actual offers on one brief. Selective is general substring search. Exact is a distinct ID lookup.

| Workload | Phase 10 | Checkpoint 31 | Integrated repeat |
|---|---:|---:|---:|
| resolve+project | 35.395 / 37.673 | 40.742 / 44.287 | 40.157 / 43.49 |
| protected8 | 82.903 / 87.567 | 91.717 / 100.627 | 89.569 / 95.636 |
| replay10 | 1.892 / 2.435 | 2.059 / 4.732 | 1.962 / 3.039 |
| replay50 | 4.018 / 5.261 | 4.816 / 6.121 | 4.495 / 6.882 |
| replay100 | 7.158 / 7.905 | 7.983 / 9.098 | 7.584 / 8.998 |
| batch1000 | 1432.522 / 1498.914 | 1500.373 / 1600.207 | 1509.446 / 1528.132 |
| compare3 | 15.135 / 17.442 | 15.994 / 19.7 | 15.427 / 20.398 |
| selective | 41.017 / 49.592 | 47.594 / 50.352 | 48.38 / 50.321 |
| exact | 1.574 / 2.56 | 1.688 / 2.503 | 1.661 / 2.356 |

The first run took 1.500 seconds median for the 1,000-case batch against 1.433 seconds in Phase 10. The 100-task replay rose from 7.158 to 7.983 ms. The source diff left the simulation kernel and its benchmark unchanged. Resolve and project still issued 18 queries, the protected path 39 and the three-offer comparison five. The new optional scoped proposal schema affects declaration parsing. No new Finder query is invoked in those earlier workloads. These serial measurements do not isolate a cause for the variation.

At 10,000 rows the first substring median rose from 41.017 to 47.594 ms. The repeat measured 48.380 ms, about 18% above Phase 10. Both new query plans visited all 10,000 inquiry rows to return one match. The distinct exact lookup used one inquiry row. The three-offer plan used three inquiry rows and retained its scoped joins and locks. No inbox predicate, security check or search semantics were changed. General substring scanning remains an open performance issue. The raw artifact retains smaller runs, SQL plans, timings and heap samples.

## Running the checks

Use pnpm with the frozen lockfile. The test target must be the isolated loopback PostgreSQL cluster on port 55433. Migration 0013 is required for private history. Only the test database was migrated here. The owner development database remains unmigrated. Run each job separately under the [checkpoint protocol](git-workflow.md) and inspect the counts before staging.

```sh
export RELAY_AI_ENABLED=false RELAY_TARGET=test
pnpm install --frozen-lockfile
pnpm db:check
pnpm db:migrate
pnpm db:check
node --test scripts/checkpoint.test.mjs
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm intelligence:eval
pnpm matching:eval
pnpm scout:eval
pnpm offers:eval
pnpm coalition:eval
pnpm simulation:eval
pnpm alternatives:eval
pnpm test:security
pnpm alternatives:bench
pnpm simulation:bench
pnpm offers:bench
pnpm build
RELAY_WEBKIT=1 RELAY_FIREFOX=1 pnpm test:e2e
```

The Finder evaluation requires test PostgreSQL and intercepts fetch to reject network requests. It runs in CI alongside prior gates. The regression suite uses fictional data and local accounts. Existing Scout tests exercise local synthetic delivery separately. Finder clarification tests require a draft with zero delivery.

## Limitations and extension points

- The owner database was left unchanged. Hosted CI, physical-device and assistive-technology testing, native print dialogs, production data and production calibration remain unverified. Browser evidence covers keyboard interaction, emulated viewports, print styles and invocation with a stubbed dialog.
- This is a bounded search across current retained evidence. A different pool, expired quote, new day or changed engine can require a fresh review. Replay is conditional on retaining authorized source versions. It is deliberately unavailable after revocation.
- The system models supported structured declarations. It cannot verify real supplier availability, material safety, route independence, price validity beyond the supplied terms or actual fulfillment. The independently verified equivalence path is tested synthetically. Production technical alternatives require further evidence. The deadline extension is an exploration of timing only. No buyer action here waives binding specifications.
- A future evidence adapter could supply authorized, versioned technical attestations. Richer allocation menus would need independent bounds and oracle tests. Additional transport modes require scoped schedule, custody and cost evidence. The unchanged substring path remains a scaling limitation. No new commercial lifecycle or autonomous execution is included. No unresolved correctness failure was observed in the final gate.
