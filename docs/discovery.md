# Autonomous Discovery

## Running a private investigation

Open **Discovery** in a signed-in buyer workspace and select a confirmed requirement. Review quantity, unit, destination, delivery deadline and commercial limit. Prices use integer paise. Free text cannot authorize work.

1. Choose supplier, capability, coalition, capacity, alternative, commercial, risk, evidence gap, feasibility or comprehensive. Check permitted sources and capabilities. Inquiry access is mandatory. Uncheck anything outside this run's scope.
2. Add optional source revisions where available. A plan head belongs to this requirement. Saved simulation and alternative revisions require the same plan. For price review, provide a delivered inquiry ID and response number. For negotiation, also provide your saved session and revision. Missing pins omit tasks. Invalid or inaccessible pins stop the request.
3. Set execution limits and ranking weights. Review the plan, potential follow-ups and omissions. Save a private objective and explicitly authorize one run. Edits require a new revision and review.
4. Inspect task dependencies, policy decisions, resource reservations, hypotheses, evidence paths, gaps, comparisons and coverage. An executed task can return no eligible result. Truncated search and unresolved mandatory checks cannot establish complete coverage.
5. Use the creator-only JSON download or printable report for a current record. Print opens a reauthorized plain-text projection. Use a trusted destination. Advisory handoff links to an existing review screen. Saving a Scout clarification creates a private unsent draft under separate recipient and participation checks. Review its questions in Inquiries. Discovery has no dispatch operation.

## Execution model

The objective, task and terminal result contracts use schema 1 and engine `discovery-1`. The server derives the actor, tenant and confirmed revision in a workspace transaction. Normalization rejects conflicting scope. Extra material, manufacturing or certification filters, custom freshness settings and commercial overrides outside the supported projection are rejected by the service. Correct the confirmed requirement first. Policy requires current authority, matching scope, permitted data, an allowed capability and enough budget. Outstanding buyer or manager approval blocks execution. A caller cannot self-approve.

The closed registry in `src/domain/discovery/registry.ts` specifies inputs, output envelopes, source classes, side effects and costs. Goal decomposition emits hashed versioned tasks with reasons and dependencies. Planning detects cycles, missing prerequisites and duplicate identities. Ready work is ordered by priority and task ID. The synchronous orchestrator executes sequentially with one attempt per task. No dynamic tools, arbitrary URLs, background jobs or shell execution are available.

| Capability | Evidence and limits |
|---|---|
| Supplier search and evaluation | Approved opted-in publication snapshots, up to 20 suppliers. Existing matching assesses mandatory technical, geographic, commercial and timing checks. Failures take precedence over missing evidence. |
| Capability search | Directed edges connect the supplier to published processes, products and materials. The live graph allows 64 nodes and 128 relationships. Missing upstream edges cannot establish a multi-stage process. Declarations require independent verification. |
| Capacity and coalition | Scoped capacity verdicts preserve unknowns. Coalition search uses the existing hypothetical allocation engine, a bounded source pool and up to 24 projected plans. Counts and tasks describe proposed allocations only. |
| Evidence gaps and clarification | Missing required facts, unknown mandatory checks and incomplete retrieval inform the investigation. An explicit buyer action is required to save an unsent draft. |
| Offer evaluation | A pinned delivered quotation is assessed under existing pricing, technical and expiry checks. Missing charges remain unknown. |
| Simulation | Phase 10 evaluates the current reviewed plan with a default scenario or up to eight saved cases. Results are hypothetical. |
| Alternative evaluation | Phase 11 explores one bounded candidate using the pinned plan and optional saved settings. The full planner may find other options. |
| Negotiation evaluation | Phase 12 reruns one bounded private analysis. Status counts are projected. Buyer limits, proposed concessions, fallbacks and negotiation history stay outside the discovery report. |
| Finding ranking | Technical fit, unresolved evidence, hypothetical allocations and modeled risks remain distinct. An eligible delivered offer can receive a weighted cost and delivery headroom score against limits. Cost and delivery scores each use the floored percentage of headroom against the confirmed limit, clamped to 0–100. Higher is better. A weighted mean and both single-weight extremes show sensitivity. The general ranker orders eligible candidates by Pareto front, descending score and stable ID. There is no automatic winner. |

## Evidence, decisions and stopping

Findings are deduplicated by kind, identity and status. References link tasks to findings. Supplier feasibility hypotheses compare mandatory checks against declarations. They can remain provisional, unresolved or contradicted. The domain evidence graph distinguishes support, dispute, supersession and derivation. The buyer view shows source paths and manufacturing relationships. Engine scope composition checks shared quantity, unit and applicable plan pins. A different scenario or a possible concession cannot establish a change to the current offer. Do not add benefits across engines.

A material gap can justify clarification review. A capacity shortfall can add an allocation check, a modeled delay or shortage can add Alternative Finder, and comparable offers can add private negotiation review. Each requires a relevant objective, structured evidence, existing grants and remaining budget. Each capability is scheduled at most once. The live heuristic excludes candidates with a mandatory failure from clarification work, then orders gaps by blocking severity, number of affected candidates, field and stable identity. Only gaps with a permitted supplier clarification route produce supplier topics. Repeated work is suppressed and the parent budget still gates every action. Static priorities and evidence triggers drive live work. The separate information-value and Pareto utilities evaluate structured candidates without assuming calibrated supplier success probabilities.

The contract caps runs at 100 tasks, 256 steps, 500 candidate reservations, depth 12, 256 graph nodes, 12 simulations, 32 alternative evaluations, 32 negotiation evaluations and 30 seconds. Replanning allows up to eight rounds bounded by depth. Tasks reserve conservative costs before execution. Nested allowances include scenario work inside alternative and negotiation adapters. Computational reservations can exceed observed work. A small allowance can block even a sparse search.

Coverage counts supported objective categories. Distinguish satisfaction from search exhaustion, insufficient evidence, no useful work, policy denial, budget exhaustion, partial failure, cancellation and stale sources. A deadline or interruption can discard the transaction before a terminal record is stored. Cancellation is cooperative at request, task and supported nested boundaries. It cannot preempt synchronous work or SQL statements. Check history after interruption. There is no automatic resume or replay.

## Storage and security

The private POST endpoint checks same-origin requests, identity, tenant scope and size. Mutations require a writer. Request tokens are checked against actor, requirement, objective revision and source stamp. A duplicate request can return a current result only within the same scope. Workspace locks serialize competing writes. Terminal snapshots are digest-checked and append-only. Views and exports recheck publications and source revisions. History reads are bounded to 200 objectives and 500 runs per actor and requirement, with up to ten results in a view. Older revisions can fall outside this window.

Treat all source content as inert. The browser needs same-origin requests only. The offline evaluation blocks fetch and non-test socket connections and fails on an attempt. No external AI, crawling, communication provider, purchase, reservation, counteroffer, payment or persistent agent is part of this feature.

## Verification and operations

Apply migrations 0015 through 0017 in order on an explicitly authorized target. The last migration corrects revision identity. Never reset a populated database. Use `RELAY_TARGET=test` and `RELAY_AI_ENABLED=false` for local validation. Verify the isolated database with `pnpm db:check`. Run `pnpm test`, `pnpm test:integration`, `pnpm discovery:eval`, `pnpm test:security`, `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm test:e2e`. See the CI workflow for earlier-phase evaluations and the [checkpoint protocol](git-workflow.md) for fail-closed sequencing.

`pnpm discovery:bench` uses synthetic PostgreSQL tables, savepoints and rolled-back service runs. `pnpm discovery:integrated` uses synthetic accounts, local inquiry fixtures, a reviewed plan and private negotiation history. The second benchmark retains growing test history and unpublishes its fixture afterward. Both use two warm-ups and 20 observations. Median averages the middle two values and p95 uses rank 19. Heap deltas are samples. Compare `pnpm offers:bench` separately for full-scan substring search. Local results do not establish production latency or supplier reliability.

Run `pnpm test:e2e:extended` after building to exercise the optional Firefox and WebKit projects followed by both Chromium projects. Each group starts a separate local server. This isolates bursts of synthetic registrations while retaining the application rate limits and the same test selection. Either job can stop the gate.

The [phase record](phase-13.md) tracks milestones. Persistent execution, external sources, live communications, new planner states and commercial authority remain out of scope. Any Phase 14 work requires separate authorization.
