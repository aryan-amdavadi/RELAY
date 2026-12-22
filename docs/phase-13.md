# Phase 13 · Autonomous Discovery

## Execution plan and baseline

Phase 13 adds a bounded buyer-initiated discovery run over authorized RELAY data. Discovery is a synchronous, request-scoped, deterministic orchestration of an allowlisted set of local capabilities. It does not use external AI, network supplier research, supplier communications, background workers, or commercial execution. Recommendations remain advisory and evidence-linked. Unknown constraints prevent feasibility and all amounts remain integer paise.

The independently verified starting point is `76ede37ee723e0f6e6f177d554f10df532be676c` on `main`. The unrelated untracked `Phase 10/` directory is preserved. Baseline lint, strict type checking and 337 unit tests passed. The isolated `relay_test` database check passed and the PostgreSQL integration suite passed 130 tests with no failures or skips. A sandboxed database check initially failed to create a local `tsx` IPC socket; rerunning the same test-only checks with approved local access succeeded. The Phase 12 handoff also records two transient integration timeouts in an earlier full run; isolated integration and its subsequent full gate passed. Their cause is not established and will not be concealed by retries or longer timeouts.

## Checkpoint sequence

Each checkpoint is validated, recorded in the ignored local `.relay/phase13-validation.jsonl` ledger, staged by explicit paths, reviewed, and committed locally before the next checkpoint.

| CP | Scope |
|---|---|
| 01 | Baseline, plan and durable ledger |
| 02 | Isolated database preflight and reliability |
| 03–06 | Versioned contracts, objective normalization, authorization, policy |
| 07–12 | Capability registry, task lifecycle, deterministic decomposition, dependency plan, budgets and bounded orchestration |
| 13–16 | Authorized local adapters, supplier/capability/coalition discovery |
| 17–22 | Opportunities, evidence graph/gaps, prioritization, hypotheses and replanning |
| 23–26 | Simulation, alternatives, negotiation and cross-engine composition |
| 27–29 | Finding classification/deduplication, multi-objective ranking, coverage and termination |
| 30–32 | Private persistence, lifecycle integrity and authorized application services |
| 33–35 | Buyer command center, mission control, explanations, drafts, exports and advisory handoff |
| 36–39 | Acceptance, security/no-network, browser/accessibility and performance |
| 40 | Documentation, full regression and commit/ledger reconciliation |

Checkpoint 02 added a fail-closed isolated database check to `pnpm test:integration`. The check validates only the configured `relay_test` identity before starting the sequential Vitest run. The 20-second per-test timeout and no-retry behavior are unchanged. The updated command passed 130 PostgreSQL tests and the checkpoint runner sentinel passed both tests. The run took 80.87 seconds including preflight; the earlier timeout cause remains unconfirmed.

Checkpoint 03 defines strict versioned objective, task, run and result contracts with explicit source/capability allowlists, bounded execution budgets, unique references, integer-paise limits, and no client-supplied buyer or tenant identity. Targeted contract tests, lint and strict type checking pass. An initial test exposed nested Zod default behavior; the final explicit defaults are covered by regression tests.

Checkpoint 04 canonicalizes objectives against a server-authorized inquiry context. It rejects changed quantity/unit, relaxed deadlines or commercial ceilings, conflicting destinations, mismatched inquiry IDs, and unauthorized optional source pins; it uses an injected reference instant and labels missing facts unknown. Five normalization tests, lint and typecheck pass. An initial test caught a schema-name shadowing error, which was fixed and rerun.

Checkpoint 05 adds a server-only source resolver. It locks the workspace, loads the current confirmed inquiry through the Phase 06 source boundary, derives actor/tenant and constraints server-side, and rejects external optional pins until a source-specific resolver exists. The integration suite passed 131 tests, including same-tenant resolution, foreign-tenant denial and forged buyer ID rejection; lint and strict typecheck passed.

Checkpoint 06 introduces a pure centralized policy evaluator with ordered checks for cancellation, authority, tenant scope, capability/source grants, data access, commercial bounds, approval, evidence sufficiency, source freshness and remaining budget. Only `allowed` is executable; malformed policy input fails closed. Fourteen policy cases, lint and strict typecheck pass.

Checkpoint 07 adds twelve stable capability definitions with explicit typed inputs, output validation, permissions, permitted source types, side-effect class, resource estimates, cancellation semantics, failure behavior, evidence requirements and objective categories. No dynamic registration exists. The three registry tests, lint and strict typecheck pass.

Checkpoint 13 adds server-side adapters for the authorized confirmed inquiry and existing supplier discovery sources. Every call re-resolves the current confirmed brief and source revision, and uses only approved opted-in public snapshots. It projects a strict allowlist without contact or description fields. The PostgreSQL adapter test and registry tests passed.

Checkpoint 19 adds a material evidence-gap analyzer. It elevates unknown mandatory facts, groups repeated supplier check gaps, classifies disputed/expired/future sources, and exposes incomplete retrieval. Recommended next tasks are emitted only when their capabilities are permitted; any clarification draft remains explicitly approval-gated and unsent. Three gap tests, lint and strict typecheck pass.

Checkpoint 18 adds a bounded evidence provenance graph with source category, hashed source reference, source revision, field, claim digest, support classification, freshness, contradictions, supersession and derived-from relations. Raw source references and values never enter the projection. Missing timestamps or expiry remain unknown; future observations are not current. Three evidence tests, lint and strict typecheck pass.

Checkpoint 17 adds typed opportunity discovery over supplier compatibility, unresolved supplier evidence, hypothetical allocations, simulation risk and explicit commercial issues. A technical compatibility statement explicitly keeps capacity, quotation and acceptance separate. Unconfirmed commercial amounts are withheld; confirmed amounts remain integer paise. Conflicting allocations are not promoted. Three opportunity tests, lint and strict typecheck pass.

Checkpoint 16 calls the existing finite Phase 09 coalition planner in preview/search mode only. Returned allocations are explicitly hypothetical and preserve unresolved/conflict states; the adapter never saves a coalition plan. The isolated PostgreSQL fixture verified the plan history head remained zero. One coalition integration test, lint and strict typecheck pass. The planner retains its existing internal state, plan and wall-clock caps.

Checkpoint 15 adds a pure bounded graph projection from approved publication claims. Supplier, capability, process, product and material nodes link only through explicit public declarations with hashed IDs and snapshot provenance. It keeps stale, conditional and unknown claims distinct and marks expansion truncation without recursive crawling. Three graph tests, lint and strict typecheck pass.

Checkpoint 14 sends the bounded supplier candidate pool through the existing Phase 06 matching engine. Required failures and unknowns retain their original outcome, a candidate is compatible only when every mandatory check passes, and matching order is retained. The PostgreSQL acceptance fixture passed with all records in the defined outcome vocabulary; lint and typecheck passed. Retrieval uses a capped candidate limit and reports truncation from the upstream pool.

Checkpoint 12 adds a synchronous bounded orchestrator. It topologically orders tasks, rechecks the provided policy decision immediately before each operation, reserves parent resources before calling an executor, validates output against the registry and prevents dependent execution after failures. It returns partial results with explicit denial, budget and cancellation status. Five orchestrator tests, lint and strict typecheck pass. Execution time/cancellation is cooperative between synchronous tasks.

Checkpoint 11 adds an immutable budget ledger that atomically reserves task, step, candidate, graph, simulation, alternative and negotiation counts against one parent objective. It enforces duration at the injected clock boundary and never partially charges a denied nested call. Nine governor tests, lint and strict typecheck pass after removing a lint warning. Timing is cooperative between tasks; synchronous subcalls do not provide hard real-time interruption.

Checkpoint 10 adds a bounded dependency-graph validator and deterministic topological scheduler. Duplicate tasks, missing/self dependencies and cycles are rejected; simultaneous ready tasks are ordered by priority then stable ID. Readiness advances only after dependency completion and failures block dependents. Three planner tests, lint and strict typecheck pass.

Checkpoint 09 decomposes each objective family into distinct supplier, capability, capacity, coalition, commercial, risk, evidence-gap and feasibility steps. It deduplicates canonical tasks, wires available prerequisites, and reports omissions for missing permission, source, pin or nested-engine budget. Comprehensive objectives coordinate these families while respecting task limits. Three decomposition tests, lint and strict typecheck pass. Initial tests observed earlier source-gate precedence than expected and were corrected to assert the actual policy order.

Corrective checkpoint 03a binds optional offer, fulfillment-plan, simulation, alternative and negotiation IDs to explicit revisions. A review found IDs alone could accept stale pins. The contract, normalizer and server context resolver now reject missing or unauthorized revision pairs; all 31 domain tests plus the PostgreSQL source-context test, lint and typecheck pass.

Checkpoint 08 creates versioned canonical tasks from the validated capability input, objective identity, capability version and dependencies. Stable task IDs use an injected digest function over canonical JSON; invalid non-JSON data and duplicate dependencies are rejected. Three task identity/state tests, lint and strict typecheck pass.

The complete acceptance scenario families, task definitions and safeguards are specified in the supplied Phase 13 master prompt. No separate companion JSON file was present beside the supplied prompt at baseline; scenario coverage will be implemented from its 100 named families and assertions documented with the evaluation artifacts.

## Evidence and boundaries

The development validation ledger is distinct from application discovery history and contains only commands, statuses, test totals, commit hashes and sanitized limitations. It is ignored by Git and will be exported with the final report. No owner development database migration, real account fixture, external provider, supplier outreach, order, reservation, payment, push or deployment is authorized.

Checkpoint 20 adds deterministic next-task prioritization using an explicit, inspectable heuristic: expected information value is the floored product of uncertainty reduction, decision impact and success likelihood, with efficiency calculated against estimated cost. Unpermitted, stale, dependency-blocked and approval-gated tasks cannot be recommended; duplicate equivalent task IDs are collapsed and conflicting duplicate identities fail. This is a prioritization heuristic, not a calibrated empirical probability model. Three tests, lint and strict typecheck pass.

Checkpoint 21 adds deterministic hypothesis evaluation over proposition keys and sanitized evidence metadata. It classifies a hypothesis as supported only when every claim has current document-supported or independently verified support; self-declared or historical evidence remains provisional, while stale, disputed or missing evidence remains unresolved. Supporting and opposing strong evidence is reported as conflicting. The evaluator processes no source text. Three tests, lint and strict typecheck pass.

Checkpoint 22 adds bounded plan adaptation. A revision is accepted only when new evidence references justify every proposed task, and every task stays within the original objective, capability grant, task cap and dependency graph. Existing task records remain unchanged; equivalent tasks do not rerun. Revisions stop at their explicit limit, and unchanged evidence produces a no-progress result. Three tests, lint and strict typecheck pass.

Checkpoint 23 adds a Phase 10 adapter for pinned fulfillment-plan simulation. It validates exact source identity/revision, checks the remaining parent simulation allowance before running, delegates to the existing deterministic engine, and discards partial results after cancellation or invalid input. Outcomes remain hypothetical and cannot reserve capacity or mutate plans. Three integration tests, lint and strict typecheck pass. An initial test fixture contained an invalid task reference and failed closed; the corrected synthetic fixture and full checkpoint gate passed.

Checkpoint 24 adds a Phase 11 adapter that validates a revision-pinned authorized study and delegates search to the existing bounded Alternative Finder. Its candidate-evaluation setting is capped by the remaining parent allowance; cancellation discards partial results and only Phase 11 feasible results receive its ranking. Three integration tests, lint and strict typecheck pass. An initial malformed-study test exposed an exception at the adapter boundary; the adapter now returns a sanitized invalid state.

Checkpoint 25 adds a Phase 12 adapter over validated buyer-authorized offer, negotiation history and policy inputs. It caps both candidate evaluations and internal simulations by the remaining parent budget, rejects stale pins, discards partial cancellation results, and returns only result counts plus a confidential advisory summary. It omits private floors, BATNA, weights, and proposed commercial terms from general discovery findings. Three integration tests, lint and strict typecheck pass. The first run exposed a test hash callback mismatch and the gate identified an unvalidated optional Phase 11 report; both were corrected before this passing gate.

Checkpoint 26 adds cross-engine composition over sanitized, typed source revision, assumption, finding and evidence projections from Phases 10–12. Shared assumptions are merged only when their claim digests and verdicts agree; contradictions, missing engines and cancellations remain explicit. Findings deduplicate by stable ID and status disagreements become insufficient evidence. The composer does not claim an overall procurement winner or alter source records. Three composition tests, lint and strict typecheck pass after an initial type narrowing correction.

Checkpoint 27 adds canonical finding classification and deterministic deduplication by objective, category, subject digest and claim key. Duplicate evidence references are merged; opposing outcomes remain a conflicting finding with per-status evidence variants, while unknown evidence alone does not negate an otherwise supported claim. Three tests, lint and strict typecheck pass after explicit TypeScript narrowing.

Checkpoint 28 adds transparent multi-objective ranking with integer-paise cost and delivery-day bounds. Candidate desirability scores are normalized from buyer reference limits; weighted score and Pareto front are both reported. Only candidates explicitly feasible with complete mandatory evidence and known cost/delivery enter ranking; no feasible candidates means no ranked opportunity. Three tests, lint and strict typecheck pass.

Checkpoint 29 adds objective completion and termination evaluation. It calculates mandatory requirement coverage, checks required capability completion and search completeness, and distinguishes satisfied, search exhausted, no useful tasks, insufficient evidence, policy denial, budget exhaustion, cancellation, source staleness and execution failures. A mandatory unknown always prevents satisfaction. Three tests, lint and strict typecheck pass.

Checkpoint 30 adds two tenant-bound, actor-private persistence tables for discovery objectives and completed run revisions. Each objective body is schema-validated and bound to the current source stamp; objective revisions are append-only. Run records require a saved objective, terminal state, matching objective/run identities and current source stamp. Request tokens are idempotent and conflicting retries fail. No running or recurring job is persisted. Drizzle migrations 0015 and 0016 were applied only to the isolated relay_test database; the owner development database was not touched. Two integration tests, lint and strict typecheck pass. The ledger records the sandbox socket denial and subsequent source-stamp, SQL quoting, lint and in-memory digest corrections.

Checkpoint 31 binds every persisted run to the source stamp captured when its authorized execution began. Appends reject stale stamps, nonterminal running states, conflicting idempotency tokens and stale competing revisions. The transaction rolls back if cooperative cancellation is observed after the insert; a concurrent test confirmed only one request can append revision 2. One expanded PostgreSQL integration test, isolated database check, lint and strict typecheck pass.

Checkpoint 32 adds the authorized buyer initiated discovery service and same-origin authenticated POST route. It supports opening a plan, saving an objective, running one bounded synchronous discovery and viewing private history. Each request re-resolves the current confirmed source scope; duplicate run requests return the persisted result, while changed inputs, stale scope, cancellation and unauthorized access fail closed. Only locally authorized supplier snapshots and read-only coalition previews are executable through this service; unpinned Phase 10–12 inputs remain unavailable at the application boundary. No background worker, outbound provider or communication path is added. Test database preflight, three PostgreSQL service/history/context integration tests, lint and strict typecheck passed. The sandbox denied the `tsx` IPC socket twice; the explicitly scoped test-only escalation gate passed. A temporary diagnostic mismatch message found during implementation was removed before staging; errors remain sanitized.

Corrective review: objective saves and discovery runs now require a writer role; read-only members may inspect the authorized plan and history only. The service integration test asserts viewer denial for both mutations before discovery execution.

- 32b. Execution checks the exact saved objective and latest revision before retry lookup. Required approvals block unapproved work. Comprehensive planning uses registered capacity inputs, caps retrieval by reservation and analyzes gaps after candidate tasks.

- 33. The private Autonomous discovery page lists visible confirmations, requires explicit plan review, supports revision creation and one synchronous run, and clears superseded client requests. Browser coverage follows at 38.

- 34. Mission control displays actual dependencies, policy decisions, source links, supplier hypotheses, coverage and resource reservations. New gap evidence can add a permitted clarification review within the original run. No messages are generated.

- 34a. Discovery resolves reviewed plan heads, simulation cases, private alternative settings, delivered offers and saved negotiation sessions inside the locked transaction. It reserves nested replays before execution. Each alternative or negotiation task examines at most one candidate. Stale pins deny access.

- 35. Exports and print views require the current creator and recheck publications, coalition stamps, saved inputs and access. Selected mandatory unknowns can create an unsent Scout draft using existing filtered templates. Eligible findings link to advisory review. The planner has no separate draft lifecycle.

- 36. Version 1 of pnpm discovery:eval exercises the 100 numbered families with independent assertions over synthetic domain and PostgreSQL fixtures. The process denies fetch and all TCP destinations except the local test database.

- 37a. A second revision failed because 0015 used objective ID alone as the primary key. Migration 0017 changes the key to (id, revision), retaining scoped foreign keys and existing data. Only relay_test is migrated.

- 37. Capability and source grants constrain optional resolvers and registry input checks. Security cases cover forged scope and retries, approvals, private negotiations, changed offers and network denial. CI includes discovery acceptance and the expanded security subset.

- 37b. Migration tests verify 46 public tables and 18 journal entries on clean installation, upgrade from Phase 12 and both intermediate discovery schemas, and preserve revision 1 when inserting revision 2.

- 38. The production Chromium workflow exercises guest exclusion, confirmed requirement selection, keyboard review, scope changes, request cancellation, budget exhaustion, timeline, JSON download, reload and revision creation at desktop and mobile widths.

- 38a. Gap-only work now retrieves approved checks. Structured shortfalls, comparable offers and modeled delays can justify bounded, granted follow-ups. Coverage informs completion. Technical opportunities remain separate from eligible quotation headroom. Additional unsupported constraints fail closed.

- 39. Use pnpm discovery:bench for isolated service, graph and engine timings with two warm-ups and 20 measured operations. Run samples include savepoint rollback and no retained run history. Compare the original benchmark scripts separately.

- 39a. The buyer can trace supplier and manufacturing evidence, inspect quotation headroom, and review advisory links and unsent Scout questions. Cross-engine composition compares shared quantity, unit and plan pins. Regression cases exercise concurrent replay, cancellation and structured export contents.
- 40. See the [operating guide](discovery.md) for discovery controls, private history, source grants, directed evidence, nested limits, cancellation and handoff. Local validation, measured workloads and Git reconciliation are recorded separately from application history in the ignored Phase 13 ledger and report.

- 40a. Separate same-claim contradictions from failed mandatory checks. Suppress clarification for excluded suppliers, prioritize shared material gaps and expose category outcomes, hypothesis evidence and ranking sensitivity. The extended gate includes Chromium, WebKit and Firefox projects.
- Final verification passed 434 unit, 144 PostgreSQL and 45 browser cases. The 417 security checks overlap. Discovery passed 100 scenarios and 159 comparisons with zero external attempts. The first combined matrix hit signup throttling. The split matrix passed all 11 optional cases and exposed a mobile editor readiness failure. Both Chromium projects passed all 34 cases after waiting for enabled workspace controls. No auth limits or timeouts changed.
