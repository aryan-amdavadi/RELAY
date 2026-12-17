# Phase 09 · Coalition planning

Baseline main at dbc3f517ec21504cba919f0c77ea8b4658361795 with only the untracked Phase 9 input directory. The original 234 unit, 99 PostgreSQL and 39 browser journeys passed including four restart projects. The overlapping security run passed 117 + 62. The evaluator runs reproduced 38 intelligence checks, 45/45 matching and 28/28 Scout coverage, 52 quotation cases, eight groups and ten holdouts. Frozen install, both database checks, isolated test migrations, validator sentinels, lint, strict TypeScript and build passed. At 10,000 synthetic responses, selective inbox search visited all 10,000 rows and took 46.974 / 50.477 ms median / p95. Three-offer comparison took 17.571 / 18.340 ms. The local sanitized ledger lives in .relay/phase09-validation.jsonl.

## Implementation plan

1. Define exact planning contracts and proposed recipes against immutable confirmed facts. Validate graph, backward flow, capability scope, transfers, calendar windows and per-allocation prices. Enumerate bounded allocations and compare nondominated alternatives.
2. Extend the tenant-scoped revision chain and reauthorize against current supplier participation. Keep partial evidence separate from whole-order inquiries. Provide private review, versioning and explicit unsent drafts.
3. Build accessible review and a separate synthetic laboratory. Exercise the supplied scenario specification, independent labels and oracle, concurrent revocation, browser restart and measured performance before the integrated gate.

No booking or supplier agreement is created. No real outreach, external AI, new solver or commercial commitment is needed.

## Use the planner

Run the documented local PostgreSQL setup and `pnpm db:migrate` before using the new routes. Open **Plan with multiple suppliers** from a confirmed requirement. Propose the sequence, yield, input ratios, permitted splitting, arrival policy and coordination cost. A blank amount is unknown. Use zero only when no fee applies. **Update proposed steps** resets review. Check the textual graph, every constraint and its owner, the suppliers to include and the comparison priority. The confirmation applies only to this proposal on the current brief.

**Search plans** explores alternatives without creating inquiries. Select up to three to compare actual lots, cost lines, deposit exposure, declared resources, transfer responsibilities and timing. A buyer can save an unresolved plan to investigate gaps. Open the saved revision to inspect it, prepare task inquiries, refresh or export an authorized JSON copy. Archive adds a terminal record to the current chain. Saving a newly reviewed search can start another active revision. A changed stamp withholds prior details. Refresh the recipe, review it again and explicitly save the new evaluation. Only eligible plans enter the ranked list. The planner never automatically replaces a revision, dispatches a request, reserves capacity or places an order.

Use **Draft task inquiries** for up to five allocations. Each task has an independent, immutable exact recipient preview in Scout. The projection includes product, process, specification, input format and ratios, output, location, yield, quantity, calendar origin and three questions. It omits the buyer ceiling, other bids, private assumptions, alternative participants and the parent graph. Each inquiry requires separate approval and internal dispatch. Real delivery remains outside this exercise. The supplier can submit or revise structured terms, flag unknowns, decline or withdraw. Review the returned evidence in a fresh search. Existing whole-order Scout editing and follow-ups stay separate.

Open `/coalition-lab` for four isolated, synthetic examples. At the fixed evaluation instant, fictional Coral and Slate each charge ₹21,000. Four production days, one transfer day, four finishing days and one final transit day deliver 150 boxes on day 10 for ₹42,000. Two interchangeable 75-box lots at ₹12,000 each finish on day 5 with independent capacity and separate arrivals permitted. Removing the transfer evidence leaves the serial plan unresolved. Assigning 300 units of work to a common 200-unit machine produces a conflict.

## Modeling rules and boundaries

- The deterministic TypeScript domain consumes confirmed facts and an explicit instant. The reviewed recipe is a proposal, never a supplier fact. One final output anchors at most ten tasks and six inputs per task. Reverse demand propagation uses integer ceiling division of output × ratio × 10,000 by yield basis points per input. Assemblies require each component. Intermediate work never inflates finished units. A configured minimum manufacturing yield is checked against each declaration. Purchased units are integral, with at most a million per quantity. No automatic conversion between incompatible units or grades.
- The coverage matrix links each recognized required constraint to a task. Optional preferences are separate. Unsupported, unconfirmed, ambiguous, extra-scope, multi-stop and pack requirements can block eligibility. The bounded builder supports a complete order or production, lid/base assembly, personalization, inspection, packaging and transport. No arbitrary workflow execution.
- The candidate pool uses fresh authorization, moderated publications and enabled Scout policies. Up to 50 publications enter retrieval. Product and unit seeds are leads only. The first matching claim per publication and task is retained. Suppliers must also satisfy the existing Scout participation rules for the confirmed brief and task quantity. This can exclude specialists willing to handle only part of an order. Exact process, material, grade, dimensions, acceptance and facility must be declared for the scoped work. No inference from organization similarity. Explicit rejection is a conflict. Missing consent, evidence or validity leaves work unresolved. Legacy whole-order offers are assessed separately under Phase 08 and cannot be prorated into lots.
- Up to two different suppliers per split task, with minimum, maximum, lot and parallel consent checks. Capacity is a declared total over the calendar, keyed by a common resource identifier across suppliers and tasks. Inconsistent limits require review. A serial earliest-fit scheduler assigns contiguous working days including setup in stable graph order, with a barrier at each join. Processing intervals are half open. Earliest and latest passes include precedence, each applicable inbound transfer and final transit. Deadlines use the workspace calendar day, strict or inclusive, over a 365-day horizon. Multiple separate arrivals cannot prove one consolidated shipment.
- Every cross-facility pair requires routing evidence, acceptance, custody, packaging, duration and transfer charges. The receiver declares a separate charge per incoming lot. The quote covers its task including applicable outbound work and excludes these inbound charges. Split-to-split joins conservatively require every incoming lot to be accepted by each dependent allocation. Transfer declarations apply uniformly to the specified inputs. More complex routing, batching and cross-docking require manual review.
- Phase 08 pricing runs per actual allocation in integer minor units with checked arithmetic, explicit tax rounding, mandatory extras, condition and validity checks. Only explicitly permitted tiers can extend to different quantities. The supplier response workflow requires the exact quoted quantity. Distinct fees remain distinct. Shared fee deduplication needs the same scope, identity, amount and currency. Unknown mandatory amounts keep totals open. Advances and refundable exposure are separate from delivered price. The strict budget operator excludes equality. No currency conversion, future price guarantee, probabilistic prediction or reliability score.
- A conflict overrides open questions. Only current eligible results enter the Pareto frontier across delivered cost, modeled arrival, supplier count, transfers and evidence gaps. Equivalent alternatives retain stable keys. The chosen priority orders eligible results without a weighted score. The route returns up to 24 alternatives. Counts refer to all evaluated plans within scope.
- Bounded deterministic traversal prunes infeasible lots and caps candidate options at 1,000. Defaults are 30 candidates per task, 2,500 explored states, 128 evaluated plans and a 600 ms cooperative deadline. The API exposes the termination reason and coverage, including retrieval clipping. Complete means exhausted within this discrete model and schedule policy. Truncated runs show best known results only. Whole-supplier combinations within the retained pool are attempted before split branches. Early branches can consume the cap. Narrow the supplier set for deeper coverage. The deadline is checked between branches and excludes database and network overhead. No solver library or general optimality guarantee.

## Security, lineage and limits

The private POST route checks origin, session actor, active tenant, size, strict operation schemas and brief permissions before projection. A transaction locks the requirement and checks publication, consent, freshness and participant scope. A SHA-256 digest binds policy, confirmed intent, day, zone, task graph, declarations, scoped offer revisions and baseline. Selection and saved operations are rebuilt on the server. Client IDs confer no access. Concurrency uses locks, optimistic revision numbers, unique constraints and immutable snapshots. Revocation or conflicting changes require a refresh. Full scope conservatively invalidates a saved result even on unrelated changes inside the retrieved pool. The latest delivered matching inquiry per task option supplies one exact quantity at a time. Past quantities cannot be combined to infer a tier. Calendar declarations use day offsets and require renewed evidence after the workspace day changes.

The application appends reviewed and archived snapshots. Drafts before saving live in the browser. A newer revision supersedes the prior one. Diff details are limited to still-authorized comparable revisions. Prior immutable evaluation records remain private for audit. Actor deletion nulls the author reference. Organization or parent confirmation deletion cascades to plans. Archiving retains the audit record. No retention timer, downstream export recall or production purge policy is supplied. Scoped inquiries retain Scout history and access controls. Row-level security was considered as an additional defense. No non-bypass role or pooled tenant-context test was established, so isolation relies on application authorization and scoped database relationships.

Remaining launch blockers include production identity and secret management, restore-tested backups, retention and deletion policy, moderation, upload malware controls, hosted CI, physical device and assistive technology testing, live provider authorization and regional tax and commercial review. Resource identifiers, declared capacities and custody terms need verification before real use. Nothing here creates an enforceable agreement.

## Local performance

Measurements used synthetic inputs on macOS x64, Intel Core i5-8279U at 2.40 GHz, eight logical CPUs, 8 GiB RAM, Node 22.18.0, pnpm 11.18.0 and local PostgreSQL 14.23. For each size, three warm-ups preceded 20 measured runs. Median averages samples 10 and 11 after sorting, p95 uses sample 19. Times below are milliseconds. These single-host observations vary with load and cache state.

The pure search benchmark includes parsing, evaluating and Pareto comparison for two serial tasks with one transfer edge and no splits. It issues zero queries. The 30-per-task, 2,500-state, 128-plan and 600 ms defaults apply.

| Options | States | Plans | Median | p95 | Termination |
|---:|---:|---:|---:|---:|---|
| 10 | 30 | 25 | 12.783 | 16.805 | exhausted |
| 100 | 133 | 128 | 42.378 | 44.957 | plan limit |
| 1000 | 133 | 128 | 144.599 | 192.399 | plan limit |

Catalog testing measured the existing matching service and its authorized retrieval path with a 50-publication cap. The 10,000-record run returned a median / p95 of 86.549 / 119.144 for selective retrieval through hydration, evaluation, sorting and recording (three queries), 73.930 / 122.618 for a broad term (three queries) and 70.672 / 85.849 for the matching service (nine queries). These timings do not cover an entire planner request. The 100-row measurements were slower than larger pools. The ledger retains the outliers and query plans.

The Phase 08 benchmark used isolated temporary tables with synthetic responses. Three-offer comparison uses five queries. Each inbox mode uses one. Cells are median / p95.

| Responses | Compare three | Inbox broad | Inbox substring by ID | Exact inquiry ID |
|---:|---:|---:|---:|---:|
| 100 | 16.494 / 22.882 | 3.074 / 4.158 | 2.117 / 3.158 | 1.561 / 2.443 |
| 1000 | 16.916 / 19.261 | 2.370 / 3.012 | 5.943 / 9.085 | 1.582 / 2.202 |
| 10000 | 27.473 / 40.553 | 3.764 / 5.148 | 71.031 / 109.737 | 2.418 / 4.116 |

At 10,000 rows both three-offer comparison and substring search were slower than the baseline in this run. The three-offer plan still used scoped indexed lookups. The retained substring filter visited all 10,000 inquiry rows. Select **Exact inquiry ID only** to use an indexed equality scan that visited one inquiry while enforcing the same access and status filters. The exact mode requires a full ID. General substring indexing and concurrent-load performance remain open.

## Integrated validation

The functional Coalition Engine is available from confirmed requirements and in the separate fictional lab. The integrated gate ran on implementation commit 7116f4b with external AI disabled. Frozen installation, incremental development and test migrations, database checks, both fail-closed validator tests, lint, strict type checking, the production build and all requested suites passed with zero reported skips.

| Suite | Phase 08 baseline | Phase 09 |
|---|---:|---:|
| Unit | 234 | 257 |
| PostgreSQL integration | 99 | 105 |
| Production browser | 39 | 39 expanded |
| Security subset | 117 + 62 | 140 + 67 |
| Intelligence | 26 + 12 | 26 + 12 |
| Matching | 45/45 | 45/45 |
| Scout question coverage | 28/28 | 28/28 |
| Offers | 52 cases, 8 groups, 10 holdouts | 52 cases, 8 groups, 10 holdouts |
| Coalition | — | 40/40 including five PostgreSQL scenarios |

The coalition unit subset includes 23 tests with 12 independent holdout and property tests, including direct enumeration across 24 demand sizes. Five coalition PostgreSQL tests check participant isolation, consent, concurrency, export, response scope, membership loss and bounded input. The migration suite exercised fresh installation twice and upgrades at six historical points including the 11-migration Phase 08 schema. The resulting public schema has 41 tables and 12 migrations. The existing production restart journey now includes keyboard graph review, comparison, saving, reopening after restart, drafting without dispatch and refreshing after withdrawal. Firefox, WebKit and desktop and mobile Chromium ran the restart journey. The remaining browser tests ran on their configured projects.

## Corrections and test boundaries

- Two checkpoint 15 attempts stopped after the database checks passed and type checking exposed ambiguous service return types. A typed response boundary fixed the failure. The successful gate preceded the commit. A redundant validation after that commit found the staged path set empty and stopped at the staging assertion. No duplicate commit was created.
- Checkpoint 22 first stopped on a test that held the withdrawal transaction while awaiting a blocked buyer operation. The corrected test starts the stale search concurrently, releases the supplier locks, then checks rejection. An initial mobile timeout was followed by a passing isolated run. A later full rerun localized another timeout to the production CLI shutdown. The test process now drains residual HTTP connections after leaving both pages and receiving SIGTERM. It still requires the server process to exit before continuing. The successful four-project gate includes the comparison reauthorization fix and the shutdown fixture.
- Browser checks use emulation. The supplier declaration workflow and JSON export authorization were tested through local services. No real supplier response quality, downloaded file handling, live provider behavior, hosted CI, physical device or screen-reader results are claimed.
