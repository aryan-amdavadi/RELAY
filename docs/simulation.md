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
