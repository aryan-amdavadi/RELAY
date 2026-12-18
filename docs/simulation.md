# Fulfillment simulation

## Starting point and scope

Verified main at 96f2a8c4f33eeb06ad2d9c46bc5e158bccd37e66, 24 commits after dbc3f51. The existing Phase 09 ledger has 90 events. Only the supplied Phase 10 directory was untracked. No earlier input folder is used. The offline gate uses separate argv jobs. Its sentinel checks exit 37 prevents the following job and verifies invalid or unavailable commands. Records are appended to `.relay/phase10-validation.jsonl` with UTC timestamps, HEAD, command, exit, counts and local commit evidence.

Build from authorized reviewed inputs, verify replay parity, add bounded stress cases and sensitivity, persist private assumptions, then validate the buyer journey, synthetic laboratory and performance. Keep supplier data and the original plan immutable. No external provider or dispatch belongs in a simulation.

## Source coverage

| Input | Authority, scope and units | Validity and fallback | Permission and verification |
|---|---|---|---|
| Demand and limits | Confirmed brief and Phase 09 graph, integral units, days, currency minor units, strict or inclusive | Same confirmation only. Missing or unsupported facts stay unknown | Current resource, simulation integration |
| Selection | Latest reviewed plan, assignment IDs, publication version, search cap | Verify digest, current stamp and exact quantities. No search completeness upgrade | Buyer workspace, supersession test |
| Calendar | Scoped Scout response, working day offsets by common resource, declared capacity for window | Current day and zone. Missing overlap, duration or working days cannot prove ETA | Published eligible recipient, calendar and withdrawal checks |
| Flow | Coalition topology, BOM ratios, basis-point yield and integer lots | All predecessors join before processing. Distinct final deliveries need explicit authority | Rebuilt selection, conservation and parity tests |
| Handoff | Scoped route, acceptance, transfer days and declared charge per inbound lot | Distinct facilities require evidence. Unknown transit leaves time open | Delivered response only, pickup tests |
| Delivered cost | Phase 08 calculation per scoped allocation and explicit reviewed coordination | Check at decision instant, fixed minor units and bounds. Separate deposits. No estimated premiums | Authorized plan, offer evaluation and cost holdouts |
| Evidence and privacy | Confirmation, publication, recipient settings and response revisions under locks | Expiry, blocking, withdrawal or lost authority prevent protected replay | Current membership, read and write checks, export and race tests |

Phase 09 runs earliest and latest passes in dependency order, with stable assignment order, contiguous day slots, setup, shared-resource queues, inbound transfers and final transit. Its time origin is the reviewed local planning day. Precision below one day is unavailable for those declarations. An unknown duration blocks a supported schedule. The search retained up to 30 options per task and 128 evaluated plans by default. A single selected replay is scoped to its original retrieval.

Baseline query measurements use `pnpm offers:bench` on isolated synthetic PostgreSQL tables with 100, 1,000 and 10,000 responses. Three warm-ups precede 20 samples. Median averages the middle two values and p95 uses rank 19. EXPLAIN ANALYZE records operator types and row counts without SQL parameters. Substring lookup by a full thread ID and explicit equality are separate workloads. Three-offer review includes authorization and pricing.

The baseline reproduced 257 unit, 105 integration and 39 browser tests, 140 + 67 overlapping security tests, 38 intelligence checks, 45 matching and 28 Scout checks, 52 offer cases plus eight comparison groups and ten holdouts, and 40 coalition scenarios. The 10,000-row median / p95 in milliseconds was 14.371 / 15.744 for three-offer comparison, 38.227 / 39.411 for substring search and 1.526 / 1.616 for exact lookup.

## Run a review

From a confirmed brief, open multi-supplier planning, review the proposed graph, search and save an allocation. Open the saved plan and choose **Simulate fulfillment**. A single-source allocation uses this same route. Review the baseline, evidence issues, day zero, calendar windows, quantity and arrival before entering a change. All results are conditional. Capacity is unreserved.

Choose a task, set its release offset, extra work, closure or supported transport assumption, enter any total surcharge in minor units and rejected units, then run. A closure can target the task, known resource or known site. Keep other task changes to build one joint case. Reusing a task replaces its edit. The form supplies the case's total surcharge, loss and weight. Add to set retains the prior case. Compare the affected path and the table of waits against the unchanged plan. Single-change sensitivity always varies the selected release from the baseline. Cancel discards the pending browser result. Refresh after interruption to check whether a save committed before the request was aborted.

Save evaluated scenarios to append a revision. Replay a listed revision after reload. Compare at most two more rechecked selections for the same graph, day and current source stamp or scoped whole-order offers with sufficient evidence. Results stay in separate columns. A prior revision is an allocation proposal recalculated against current evidence. It cannot be opened as the current plan. The comparison scans up to 12 prior revisions, stopping at archival. It requires a unique matching stage, kind and quantity for task changes and declines ambiguous facility and resource mappings. A complete whole-order offer can support delivered dates and charges without establishing its internal task schedule. It cannot inherit a task-specific stress. There is no inferred score, winner or replacement search.

Download JSON or print after fresh authorization. Exports contain controls, normalized aliases, version, as-of date, limits, assumptions and checks. Treat them as confidential buyer records after download. If the plan has open questions, prepare an unsent Scout draft and review the task-specific disclosure separately. Drafts require current edit rights and the existing Scout checks. No simulation sends or approves a message.

## Synthetic Ahmedabad walkthrough

Open `/simulation-lab`. A single extra inspection hour makes the **Missed pickup** explanation visible without opening the table. Set extra inspection to zero and replay to isolate that cause. The fictional continuous calendar starts 17 December 2026 at 09:00 Asia/Kolkata. Deadline is 29 December at 09:00 inclusive. The following values are elapsed hours and INR.

| Task | Ready or processing | Delivered cost contribution |
|---|---|---|
| make0 | 0–96 | ₹24,000 |
| blanks | 96–108 | ₹1,000 |
| art | 72 | Included |
| print | max(108, 72) to 156 | ₹8,250 |
| printed | 156–168 | ₹1,000 |
| inspect | 168–192 | ₹4,500 |
| deliver | 192–240 | ₹3,250 |

All 150 usable boxes arrive at hour 240 for ₹42,000. This leaves 48 hours and ₹3,000. Artwork has 36 hours of immediate precedence float. A 24-hour slip changes nothing. At 109 the driver switches to artwork and the continuous-calendar arrival is 241. With blanks released 24 hours late and artwork ready at 132, both bind and arrival is 264. A 48-hour manufacturing slip with ₹3,000 extra meets both inclusive limits. With pickups every 96 hours, an inspection ending at 193 misses 192, waits 95 hours, leaves at 288 and arrives at 336, 48 hours late. One rejection without recovery leaves only 149 usable, so the shipment time survives but full completion is unknown. An open surcharge retains the supported floor and blocks budget approval unless that floor alone proves a breach.

Use seed 497, 1,000 draws, artwork delay 0, inspection delay 1, interval 96 and tail weight 5. The exact two-case catalog places 95/100 at hour 240 and 5/100 at 336. Shipment p95 is 240 even though 5/100 is late. The synthetic lab enumerates both scenarios first. It is a separate page with no workspace data or persisted simulation history. It sorts the catalog by unique name, draws whole joint cases with xorshift32-v1 (13 left, 17 unsigned right, 5 left), excludes zero seed and rejects the incomplete high bucket before taking the remainder. Repeat identical controls for identical results. Prefix diagnostics compare sampled conflict shares with exact enumeration. There is no fitted probability or assertion that a supplier meets any frequency.

## Calculation and limits

- Schema 1, events-1, bounds-1, minor-1 and nearest-rank-1. The pure domain under `src/domain/simulation` uses injected elapsed hours and canonical input ordering. The server resolves confirmed sources inside the same workspace transaction, projects fresh assignments, rechecks the plan after evaluation and checks membership again. A fingerprint detects changes and grants no rights.
- Process the reviewed dependency order, breaking ties by rank then task alias. The previous job releases its resource on completion. At the same instant a closure excludes new starts, reopening permits them, and a ready job may board an exact departure. Prerequisite and resource waits combine by maximum. All simultaneous binding predecessors are retained. Shared queues use fixed priority, with no backfill or optimization. Unknown resource, route acceptance or duration withholds a supported arrival.
- Half-open windows coalesce before outage subtraction. Continuous work needs a contiguous slot. Resume preserves progress, restart loses processing and setup and repeats both. Unknown interruption behavior cannot yield a positive verdict. The local shift helper projects elapsed instants through IANA timezones, including repeated and skipped hours. Reviewed Phase 09 plans retain declared day offsets in UTC, Asia/Kolkata or Asia/Dubai, with conservative whole-day starts. Hourly synthetic schedules do not create more precise supplier declarations. Stages can represent holds, loading, movement and receipt only where supported.
- Each material lot debits stock. Component demand uses integer ratios and yield. Declared minimum yield is checked against the reviewed graph. Purchased output is already net. Rework is bounded by rejects and its explicit cap. No automatic replacement or split. A complete order needs the last required usable arrival. The displayed trace uses the upper duration pass. Exact arrival needs matching lower and upper passes.
- Rebuild the Phase 09 decision with Phase 08 scoped prices at the decision instant. Fixed allocation and quantities preserve known setup, tier, freight, tax and other charge bases. Add only explicit scenario charges. Deposits and refundable exposure are separate. Do not infer a delay penalty, convert currencies or reprice a changed order quantity. Checked integer minor units and the original strict or inclusive comparator govern the decision. A proven failure takes precedence over missing evidence. An unresolved fact survives a hypothetical transit time.
- Release sensitivity enumerates a bounded grid, 0–96 hours in the workspace with day steps for day precision. The last passing sample is local to that grid. Exact freight tolerance deducts one minor unit for a strict ceiling. The lab exposes the discontinuity at the pickup cutoff. Without a pickup calendar, the artwork-only hourly sweep through 90 hours finds first impact at 37 and last on-time delay at 84. A strict budget reduces the additional ₹3,000 allowance to ₹2,999.99. Weighted quantiles use the first cumulative weight meeting the target. A missing required timestamp or unevaluated member suppresses that metric. Late, over-budget and short weights overlap. Execution, source retrieval and evidence completeness are distinct.
- Phase 09 defaults remain 30 candidates per task, 2,500 states, 128 plans and 600 ms. Phase 09 was exhaustive at 10 candidates and plan-limited at 100 and 1,000. A selected simulation inherits these limits. The event model admits 100 tasks, 32 prerequisites per task, 8,784 hours, 1,000 events by default (2,000 maximum) and 128 trace rows by default (256 maximum). Missing progress or event exhaustion yields incomplete execution. Trace truncation alone preserves the summary.
- The service accepts eight cases, 16 task edits per case, 32,000 request bytes and 1,500,000 response bytes. Cancellation and a six-second elapsed guard are cooperative between bounded steps. They cannot preempt synchronous code or an outstanding SQL statement. Local batch evaluation caps at 1,000 scenarios, lab sampling at 32 catalog entries and 10,000 draws. No database reads per draw.

## Persistence, access and handoff

`0012_simulation.sql` introduces one private table. The parent key is organization, brief, confirmation number and plan revision. An organization-scoped request key and unique revision enforce retry and write ordering. The record stores the actor reference, request, digest, stamp, case assumptions, version, signature, as-of instant, parent revision and bounded aggregate. Only the 20 most recent records are queried. There is no trace cache, background worker or saved seller evidence copy. Parent and organization deletion cascade. Actor deletion nulls attribution. Archival and supersession stop ordinary replay, without promising physical erasure. No automatic time-based purge or individual deletion screen is included.

Private POST requests require same origin, current session, expected actor, membership, organization and confirmed brief rights. Buyer edit rights are rechecked on saves and drafts. Scope and digest checks include the day, graph, supplier options, publication and response state. Reconstruct and reauthorize instead of trusting browser facts or a fingerprint. Failure suppresses the response. On withdrawal, expiry, supersession or changed membership, refresh the source and return to planning if blocked. Already downloaded data cannot be revoked and an open tab is not a live withdrawal monitor. JSON export is audited. Browser cancellation cannot undo a completed transaction. For a transport retry, reuse the same request ID, expected revision and cases. An old request cannot overwrite a newer save.

The local owner database was checked, never reset or migrated. Before using private saves there, back it up and apply the reviewed migration with `pnpm db:migrate` against the intended local development database. For local testing, run `pnpm db:up`, `RELAY_TARGET=test pnpm db:migrate` and `RELAY_TARGET=test pnpm db:check`. Use the documented isolated test database for `pnpm simulation:eval`, `pnpm simulation:bench` and the integration suites. Keep AI and communication adapters off. No new package, queue, service, model or solver is required.

Local tests provide no production certification. Production authentication and recovery, backup restoration, retention and deletion policy, rate limits, hosted CI, database isolation and operating roles, private file storage, supplier freshness and evidence quality, commercial charge and cancellation policy, load bounds, physical accessibility, independent security review and calibration on reviewed operational data remain open. The finite catalog cannot establish supplier reliability. The display of a passing hypothetical is advisory and confers no reservation or commitment.

Future work, if separately authorized, may use the approved brief and plan revisions, current assignments, trace predecessor aliases, bottlenecks, unresolved evidence, assumptions, clock and original search limits. Reauthorize these from current sources first. No alternative finder, recovery automation or new supplier search was implemented.

## Validation evidence

| Offline check | Baseline | Final |
|---|---:|---:|
| Unit | 257 | 286 |
| PostgreSQL integration | 105 | 113 |
| Browser | 39 | 39 |
| Main regression total | 401 | 438 |
| Security subset, already counted | 140 + 67 | 169 + 74 |
| Fail-closed validator | 2 | 2 |
| Intelligence | 26 + 12 | 26 + 12 |
| Matching coverage | 45/45 | 45/45 |
| Scout coverage | 28/28 | 28/28 |
| Offer cases, groups, independent holdouts | 52 + 8 + 10 | 52 + 8 + 10 |
| Coalition, including five PostgreSQL scenarios | 40/40 | 40/40 |
| Simulation, individual and weighted | — | 52 + 6 |

The final integrated gate ran against implementation commit `22c4091` for 563.66 seconds. Frozen install, local database startup, connectivity checks, isolated migration, fail-closed sentinel, lint, strict type checking, tests, offline evaluations, repeat benchmark, production build and browser projects passed. Zero observed skips or failures in this gate. No hosted run. The security subset overlaps unit and integration totals. Evaluations and benchmark iterations are separate. Database tests applied the migration chain twice to an empty disposable database, verified 13 migrations and 42 public tables, and upgraded seven starting points at migrations 3, 5, 8, 9, 10, 11 and 12. They checked existing supplier preservation, foreign keys, duplicate rejection, rollback and deletion.

### Simulation results

- The byte-identical synthetic JSON copy passed all 356 supplied field assertions. Individual results were 22 WITHIN_MODEL, 12 CONFLICT, 6 UNRESOLVED, 2 DENIED, 1 SOURCE_UNAVAILABLE, 2 STALE, 1 CANCELLED, 1 INCOMPLETE and 5 INVALID. Service distinctions are internal observations. The outward errors remain generic. All 52 statuses matched, including the 12 noncommercial outcomes. No unsupported positives among the 30 non-passing individuals.
- The 40 commercial cases each matched seven additional fields. Zero discrepancies in arrival, slack, usable units, time, budget, cost bounds or source search, each out of 40. All six proven deadline misses and four proven budget failures were detected. All five time unknowns and three budget unknowns survived, including a stale capacity case. All six unresolved verdicts survived. Group E06 retained 6/10 conflict weight and 4/10 unresolved weight, with both arrival percentiles withheld. The six weighted groups matched all 24 assertions for total weight, weighted status, p50 and p95.
- The 29 simulation unit tests include eight dedicated independent holdouts. The tick oracle checked 48 distinct closure/release cases, reversed inputs and predecessor order. Zero observed precedence breaches across these 48 schedules. Both explicit shared-machine queue tests serialized work without overlap. Additional tests covered two destinations, incompatible currency, unconfirmed resources, cross-zone holidays, cutoff closures, assembly shortages, restart, DST, overlapping disruptions, permutation, sensitivity and sampling. Serial, split and single-source examples matched Phase 09 arrivals and delivered costs in three of three comparisons while preserving capped scope. A fourth consecutive split example matched arrival and conserved 150 units. The unresolved PostgreSQL baseline remained unresolved.
- Seven simulation integration tests cover tenant isolation, unauthorized roles, revision and cancellation races, export and draft privacy, three-way comparison, withdrawal and supersession. Zero observed unauthorized disclosures across the seven journeys. The mid-run role change is injected in the locked transaction because a competing writer would serialize. No real delivery, payment, order, reservation, supplier claim or confirmed brief edit was initiated by the simulator. The draft test verifies zero delivery and no buyer budget or stress details in disclosure. Controlled fixture setup and existing Scout regression tests do use synthetic internal deliveries and responses to establish evidence states. Evaluators reported zero live requests. These checks are not a network-wide packet audit.
- Four production restart projects exercise the simulation as part of the existing 39 browser tests. Firefox runs the restart journey, WebKit the configured subset, Chromium the desktop and 390 × 844 touch layouts. The journey opens a saved plan, enters joint changes by keyboard, reads the event table, compares scenarios, saves, inspects downloaded JSON, intercepts print and checks print media, replays after process restart and checks withdrawal. It also removes the fictional inspection delay to verify the missed pickup disappears. Native print dialogs, actual paper, physical phones and assistive technology were not tested.

## Validation history

The durable ledger preserves unsuccessful gates as separate runs. No failed gate produced a commit. Checkpoint 06 stopped at unit test collection with two sample imports sharing a name. Aliasing the coalition fixture resolved it. Checkpoint 12 required an explicit sampled draw array type. Checkpoint 20 required a type correction for the evaluator's boundary results. The new consecutive split test in 22a caught an overdraw because a zero-share dependency milestone consumed material. Milestones now carry no inventory. Each was rerun from the checkpoint's first job.

## Performance evidence

All times here are real elapsed milliseconds. These are separate from simulated hours. The local machine reported Intel(R) Core(TM) i5-8279U CPU @ 2.40GHz, 8 logical CPUs, 8 GiB RAM, darwin x64, Node v22.18.0 and PostgreSQL 14.23 (Homebrew). Single-process, single-client measurements. First means first invocation of each workload, without restarting the database or flushing OS caches. The first two invocations are excluded from the warm distribution. p95 uses nearest rank. The seven-sample p95 is the maximum. Heap deltas are maximum positive before/after differences, sensitive to garbage collection, not peak resident memory.

| Workload | Warm samples | First ms | Median ms | p95 ms | SQL calls | Heap delta bytes |
|---|---:|---:|---:|---:|---:|---:|
| resolve+project | 20 | 44.081 | 35.395 | 37.673 | 18 | 2961928 |
| protected8 | 20 | 89.112 | 82.903 | 87.567 | 39 | 6405272 |
| serialize8 | 20 | 0.196 | 0.105 | 0.11 | 0 | 37624 |
| replay10 | 20 | 1.929 | 1.892 | 2.435 | 0 | 610424 |
| replay50 | 20 | 8.276 | 4.018 | 5.261 | 0 | 2733096 |
| replay100 | 20 | 8.907 | 7.158 | 7.905 | 0 | 5312160 |
| batch1 | 20 | 2.486 | 2.2 | 3.071 | 0 | 771832 |
| batch100 | 20 | 168.514 | 147.21 | 152.6 | 0 | 7346496 |
| batch1000 | 7 | 1418.32 | 1432.522 | 1498.914 | 0 | 21737384 |

The database sample has 2 normalized tasks and an eight-case response of 23490 bytes. Resolve and project includes authorization and source hydration inside an existing workspace transaction. Protected8 includes source revalidation, eight scenarios, the baseline, history and comparison discovery. Serialization is measured separately. SQL counts exclude the outer workspace transaction. No network or page rendering is included.

CPU replays use three parallel chains of 50 units sharing two presses and joining a final delivery on a third resource. One hour per job, three hours for delivery. 10 tasks, 20 events, 10 trace rows, 4282 JSON bytes. 50 tasks, 100 events, 50 trace rows, 20211 JSON bytes. 100 tasks, 200 events, 100 trace rows, 40186 JSON bytes. Batches use that ten-task graph with integer release delays modulo 320, no retained trace and no database access per trial. The aggregate retains just status, time and budget checks, shortage and timestamps. Cooperative cancellation took 18.088 ms including parsing, evaluated 10 of 1000 and withheld the percentile. This diagnostic includes work before the stop request.

### Prior regression investigation

The existing offer benchmark was unchanged throughout Phase 10. It cycles three pricing shapes, selects three actual synthetic submissions on one brief and adds unrelated synthetic threads to the same workspace. It measures authorization, SQL and pricing without a network round trip or the surrounding transaction. This is not a 10,000-way offer comparison. The Phase 08 benchmark used the same sample sizes, three warmups and 20 samples. The Phase 09 change added a distinct exact-ID measurement. Each cell below shows median / p95 in ms.

| Rows | Phase 10 | Hydrate 3 (1 SQL) | Compare 3 (5 SQL) | Broad (1) | Substring (1) | Exact ID (1) |
|---:|---|---:|---:|---:|---:|---:|
| 100 | Before | 6.963 / 7.443 | 14.194 / 14.757 | 2.477 / 2.964 | 1.934 / 2.124 | 1.407 / 1.638 |
| 100 | After | 7.15 / 10.667 | 14.851 / 31.208 | 2.654 / 3.504 | 2.028 / 3.202 | 1.397 / 2.681 |
| 1000 | Before | 7.149 / 7.616 | 13.879 / 14.755 | 2.148 / 2.277 | 5.043 / 5.312 | 1.381 / 1.554 |
| 1000 | After | 7.083 / 7.444 | 13.799 / 15.633 | 2.118 / 2.422 | 4.992 / 5.346 | 1.382 / 1.575 |
| 10000 | Before | 7.514 / 8.033 | 14.371 / 15.744 | 2.25 / 2.452 | 38.227 / 39.411 | 1.526 / 1.616 |
| 10000 | After | 7.717 / 8.35 | 14.563 / 14.99 | 2.256 / 2.579 | 40.363 / 42.287 | 1.546 / 1.765 |

At 10,000 responses, Phase 08 recorded 28.023 / 31.082 for comparison and 98.430 / 108.735 for substring. Phase 09 started at 17.571 / 18.340 and 46.974 / 50.477 and ended at 27.473 / 40.553 and 71.031 / 109.737. Its exact mode was 2.418 / 4.116. The Phase 09 slowdown was relative to its own starting run. Neither historical latency is a constant.

In the integrated rerun at 10,000 rows hydration took 7.854 / 9.553, three-offer comparison 15.135 / 17.442, general substring 41.017 / 49.592 and exact ID 1.574 / 2.56. At 100 rows, comparison p95 was 14.343 ms on repeat, against 31.208 immediately after the simulation benchmark. The timing tables retain the original variation.

EXPLAIN ANALYZE shows why the substring path scales poorly. The case-insensitive containment filter covers a concatenation of authorized name, campaign and ID fields. The 10,000-row substring query visited 10,000 inquiry rows to return one, while exact equality visited one and broad pagination stopped after 12. The three-offer query used three indexed inquiry rows, scoped response and revision lookups, locks and visibility checks. The Phase 10 comparison median rose by 0.192 ms in the first paired run and p95 fell by 0.754 ms. Substring median rose by 2.136 ms and p95 by 2.876 ms. The benchmark, inbox and pricing paths did not change in Phase 10. These runs do not isolate a causal regression from the simulation code. No query was substituted, scope reduced or access predicate removed. For future profiling, measure tenant-specific substring indexing with policy and deletion parity under load. Do not silently use ID equality as a substitute for substring search.

## Reviewing alternatives

Open [Alternative Finder](alternatives.md) to compare a current plan against proposed changes. Select a saved simulation revision to include its required stresses. Ambiguous remapping stays unresolved. The simulation revision remains unchanged.
