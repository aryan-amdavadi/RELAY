# Progress

## Phase 01 · 16 December 2026

Implemented the local buyer workspace, resettable Ahmedabad order, blank manual brief, editable limits, deterministic evaluation, sorted comparison, evidence dialogs and copy-only follow-up. The example assumes a buyer-approved premium sample and print-ready artwork on day zero. Prices include setup, applicable printing, tax and delivery.

| Scenario | Verified outcome |
| --- | --- |
| Under ₹45,000 within 12 days | A qualifies at ₹38,500 with 3 days to spare. B is 2 days late. C needs printing confirmation. |
| Extend to 14 days | B leads at ₹32,000. A still qualifies. |
| Reset and lower the limit to ₹35,000 | No feasible quote. No recommendation. |
| Set the limit to ₹38,500 | A fails “Under” and passes “Up to”. |
| Change the scope or start a blank brief | Sample quotes are withdrawn. |

### Local evidence

Node 22.18.0 and pnpm 11.18.0 on macOS. The frozen install, development server, lint with zero warnings, strict type checking and production build succeeded. Vitest passed 30 tests. Playwright passed 8 tests against the production build in headless Chromium at 1440 × 960 and emulated 390 × 844. Coverage includes budget and deadline changes, scope invalidation, manual entry isolation, keyboard details, sorting and clipboard copy. Development layout checks at 320, 390, 768, 1024 and 1440 pixels found no horizontal overflow.

The GitHub Actions workflow is configured. Hosted CI, Firefox, Safari, physical devices and screen readers were not tested. ESLint 9 is deprecated but remains the supported major shared by the installed Next.js React, import and accessibility lint plugins. Review those peer ranges before upgrading.

### Boundaries and next milestone

All quotes are fictional and limited to the exact order. No supplier discovery, sending, persistence, date parsing, authentication, database or AI is present. A browser can deny clipboard access, in which case the text is selectable. The next proposed milestone is a reviewable intent compiler with explicit uncertainty and source evidence. See [roadmap](roadmap.md).

## Phase 02 · 16 December 2026

Implemented deterministic intent compilation, six categories, editable evidence-backed fields, conditional questions, local privacy warnings, readiness, explicit confirmation, in-memory revision comparison and restoration. Prepared an isolated provider interface. No external AI provider, persistence or supplier outreach is enabled.

Verified the Phase 01 baseline before implementation. Final local checks passed with pnpm 11.18.0 and Node 22.18.0. Frozen install, lint, strict TypeScript, 100 Vitest cases, production build and 20 browser cases succeeded. The original buyer journeys still show B leading at 14 days and no recommendation at 12 days under ₹35,000. See [evaluation](intent-evaluation.md) for browser coverage and measured timings.

The parser supports bounded vocabulary and single-order briefs. Rich terms remain in the intent when basic comparison cannot represent them. Revisions are local to the active brief. Privacy flags can miss sensitive data. The next proposed milestone is private workspaces and evidence-backed supplier capabilities, subject to ownership and privacy design. See [roadmap](roadmap.md).

## Phase 03 baseline

Verified main at `5aac0be` with the expected nine commits. Frozen install, lint, typecheck, 100 Vitest cases, build and 20 Chromium and WebKit browser cases passed locally. The sole untracked build guide is preserved. Docker Compose is installed but the daemon was unavailable. PostgreSQL 14.23 tools are installed.

## Phase 03 completion · 16 December 2026

Implemented private personal and organization workspaces on main. Registration creates a personal workspace transactionally. The new dashboard, requirement library, activity feed, team and settings pages use authorized PostgreSQL data. Better Auth handles password and session management. The server checks current membership, role, visibility and version inside transactions. See [architecture](architecture.md), [permissions](authorization.md) and [privacy](privacy-and-security.md).

The existing compiler now supports persistent analysis, corrections and explicit confirmation. The authenticated editor stores mutable drafts separately from versioned history. Changes invalidate confirmation. Restoration appends a revision. Private drafts remain author-only, including in search, counts, activity and exports. Guest analysis stays in memory. Explicit import copies text alone. Supplier records and evidence are private infrastructure only.

### Local validation

| Check | Result |
| --- | --- |
| Frozen install, lint, strict type checking, production build | Passed |
| Native PostgreSQL 14.23 | Development and test startup, all three migrations and connection checks passed |
| Fresh disposable test database | Migrations applied twice successfully |
| Vitest | 101 unit and 18 integration tests passed |
| Chromium | 12 desktop and 12 emulated mobile tests passed |
| WebKit | Four guest intent cases passed |
| Development sign-in page | HTTP 200 |

The browser suite covered the original fictional offers, guest intent review, approved import, registration, confirmation, revision comparison and restoration, switching, sign-in recovery and stale edits. Both Chromium layouts recovered a draft and session across a production server restart. The final run includes fixes for pending edits on navigation and early input before React attached autosave handlers. The deletion tests used disposable synthetic accounts. See [testing](testing.md) for repeatable commands.

### Boundaries and next steps

Docker Compose configuration was validated. The daemon was unavailable, so the local runs used native PostgreSQL. Hosted GitHub Actions, PostgreSQL 17 under Compose, authenticated WebKit, Firefox, physical devices and assistive technology were not exercised. Email ownership is simulated locally. Localization choices are preferences only. No live messaging, external AI, discovery, push or deployment occurred.

The 18 planned checkpoints and two additional fixes establish a local foundation for a future phase. Before a public pilot, address the [security prerequisites](privacy-and-security.md) and test operational recovery. Phase 04 has not started. See the [roadmap](roadmap.md).

## Phase 04 audit and plan

Confirmed main at `23b45a2`, origin pointing to the owner's RELAY repository and one unrelated untracked prompt guide. The permanent [checkpoint rules](git-workflow.md) apply. Frozen installation, native development and test PostgreSQL checks, migrations, lint, strict types, build, 101 unit, 18 integration and 28 browser tests passed before implementation.

The 17-table schema already links suppliers, capabilities and evidence by tenant. The legacy repository creates private fixtures, with no managed portal, claim review or public projection. Keep these rows intact. Reuse Better Auth, the locked workspace transaction, manager policy, buyer shell and offset-preserving normalization.

1. Extend the three migrations additively. Build an opt-in organization portal with resumable onboarding and private revisioned capabilities.
2. Derive the graph from validated records. Add equipment, capacity, calendars, private attachments and independently scoped local review.
3. Generate explicit, immutable publication snapshots. Restrict buyer queries to approved fields and keep platform intervention separate from membership.
4. Exercise isolation, browser workflows and synthetic performance before documenting results and remaining launch blockers.

## Phase 04 completion · 16 December 2026

Implemented the organization supplier portal, nine-step onboarding, manual and deterministic capability entry, resources, private graph and workflow inspection, capacity planning, schedules, evidence upload and authorized download, simulated claim review, moderation, passport revisions and authenticated discovery. See the [supplier portal](supplier-portal.md), [architecture](architecture.md) and [local benchmark results](supplier-performance.md).

The initial generated migration referenced an evidence key before declaring its unique constraint. The first checkpoint 02 commit preceded successful application because the validation command continued after failure. The follow-up commit corrected SQL order before any successful application. The final migration sequence passed on both local targets and on disposable fresh and upgrade databases.

Final local validation passed with Node 22.18.0, pnpm 11.18.0 and native PostgreSQL 14.23. Frozen installation, database startup, migrations and checks, lint, strict TypeScript, 117 unit tests, 39 PostgreSQL integration tests, production build and 34 browser tests passed. Chromium ran 13 desktop and 13 emulated mobile cases. WebKit ran eight cases, including authentication and supplier publication. Both Chromium layouts recovered personal drafts and supplier onboarding from a new application process. The original guest comparison and intent journeys passed.

The separate fictional network never writes to the catalog. Local reviewer decisions are simulations. The vault accepts restricted PNG scans only. Graph and calendar views are bounded. External messaging, commercial orders, automated discovery, ranking and external AI remain outside this phase. The local baseline is ready for the next development phase. Phase 05 has not started.

Hosted CI, Docker runtime, Firefox, physical devices and assistive technologies remain unverified. See [privacy and security](privacy-and-security.md) for the complete launch prerequisites. No push or deployment occurred.
## Phase 05 · local intelligence

1. Started at 9833ef2. Frozen install, native PostgreSQL dev and test checks, migrations, lint, typecheck, 117 unit, 39 integration and build passed. The first browser run passed 33/34. Prevented workspace selection before hydration and reran all checks including 34/34 browsers. Gate tests cover nonzero and missing commands.
2. The existing intent and capability provider seams accept deterministic drafts and reject altered results. Keep those invariants. Use strict versioned task envelopes for separate suggestions. Build the private gateway and policy first, then review and reconciliation, versioned projections and retrieval, assisted workflows, accounting, evaluation and full regression. External calls stay disabled during implementation.
- 3. implement centralized intelligence gateway. Validated with the intelligence regression suite.
- 4. introduce configurable AI provider adapters. Local, synthetic and OpenAI Responses adapters passed injected transport tests. Live compatibility unverified.
- 5. implement intelligence consent and workspace policy. Private by default. Test fresh install twice, upgrades from 3 and 5 migrations and scoped revocation. No RLS or extension required.
- 6. implement hybrid intelligence routing. Validated with the intelligence regression suite.
- 7. implement AI-assisted intent compilation. Validated with the intelligence regression suite.
- 8. implement semantic capability compilation. Validated with the intelligence regression suite.
- 9. implement evidence-grounded claim extraction. Validated with the intelligence regression suite.
- 10. introduce deterministic constraint guardian. Validated with the intelligence regression suite.
- 11. implement hybrid claim reconciliation. Validated with the intelligence regression suite.
- 12. expand multilingual procurement intelligence. Validated with the intelligence regression suite.
- 13. introduce versioned semantic concept registry. Validated with the intelligence regression suite.
- 14. implement versioned intent DNA. Validated with the intelligence regression suite.
- 15. implement versioned capability DNA. Validated with the intelligence regression suite.
- 16. implement semantic retrieval infrastructure. PostgreSQL lexical and structured query ran on the test database. pg_available_extensions returned no vector extension.
- 17. introduce optional embedding infrastructure. Single concept-set batches, local or synthetic only. In-memory vectors validated, external embedding and persistent vector search disabled.
- 18. implement hybrid semantic candidate retrieval. Validated with the intelligence regression suite.
- 19. introduce ambiguity intelligence. Validated with the intelligence regression suite.
- 20. implement counterfactual constraint exploration. Validated with the intelligence regression suite.
- 21. build contextual procurement assistant. Validated with the intelligence regression suite.
- 22. build contextual supplier assistant. Validated with the intelligence regression suite.
- 23. introduce intelligence firewall and prompt registry. Validated with the intelligence regression suite.
- 24. implement AI cost accounting and budget enforcement. Validated with the intelligence regression suite.
- 25. build intelligence usage and privacy dashboard. Validated with the intelligence regression suite.
- 26. implement bounded retries and intelligence caching. Validated with the intelligence regression suite.
- 27. introduce intelligence evaluation laboratory. Validated with the intelligence regression suite.
- 28. validate AI privacy and adversarial boundaries. Guarded policy, source, external task and provider, cache after membership revocation and accounting after erasure. Global totals retain usage without deleted references.
- 29. validate hybrid intelligence user journeys. Combined signed-in lab and buyer steps to respect existing signup limits. Wait for refresh before displaying saved status. Browser coverage includes WebKit, Chromium desktop and mobile emulation.
- 30. benchmark semantic retrieval and processing. Recorded local timings and plans in intelligence-performance.md. Broad searches remain workload-sensitive.
- Integration repair after checkpoint 30. The full suite caught two route imports unavailable to Vitest. Used the existing relative API import convention and added anonymous and cross-origin rejection checks.
- Evaluation repair. A standalone Node process could finish during the synthetic timeout without emitting final metrics. An explicit failing default exit code and referenced watchdog now require all six cases and retrieval assertions to finish. Confirmed the final metrics in CLI output.
- 31. Documented the Phase 05 architecture, operating assumptions, limits and evidence. Frozen install, database checks, migrations, lint, strict TypeScript, 156 unit tests, 55 integration tests, production build, 37 browser journeys, security subset and completed evaluation passed locally. No live AI, hosted CI, Docker verification, Firefox, deployment or push. See [checkpoint history and launch prerequisites](phase-05.md). Next work requires a separate Phase 06 assignment.

## Phase 06 · Matching

- 1. Verified main at 63d1c62, 33 local commits since 9833ef2. Only the untracked Phase 6 input directory appeared. The protected prompt was absent from status and remains untouched. Frozen install, native PostgreSQL startup, migrations and both database checks, lint, TypeScript, 156 unit, 55 integration (including disposable installs and upgrades), build and 37 browser cases passed. Separate evaluation passed 26+12 checks and six scripted cases. Security subset 39+21 passed. Two gate tests passed including the exit-37 sentinel. No external AI. See [field matrix and plan](matching.md).
- 2. define revision-bound decision contracts. Validated with the matching regression suite.
- 3. resolve authorized candidate snapshots. Validated with the matching regression suite.
- 4. evaluate quantities materials and specifications. Validated with the matching regression suite.
- 5. evaluate personalization and process dependencies. Validated with the matching regression suite.
- 6. evaluate service areas capacity and deadlines. Validated with the matching regression suite.
- 7. evaluate budgets and scoped evidence. Validated with the matching regression suite.
- 8. resolve coherent supplier options. Validated the supplied synthetic dataset and tested all applicable checks, alternative configurations and shared production.
- 9. retrieve and order bounded candidate sets. Validated with the matching regression suite.
- 10. explain decisions and prioritize open questions. Validated with the matching regression suite.
- 11. persist matching runs and shortlists. Migration 0008 ties both tables to confirmed revisions. Tested empty installation, legacy and eight-migration upgrades, rollback, deletion and scoped uniqueness.
- 12. enforce run lifecycle and result invalidation. Validated with the matching regression suite.
- 13. show supplier matches and constraint details. Added confirmed-only results, filters, coverage and accessible explanations. Validated the keyboard and empty filter journey in both Chromium layouts.
- 14. compare and shortlist supplier options. Validated with the matching regression suite.
- 15. explain changes across matching runs. Validated with the matching regression suite.
- 16. add synthetic cases and held-out evaluation. Offline evaluation compares Phase 05 retrieval plus sparse fallback against an exhaustive visible scan. The fixture adapter validates synthetic inputs and passes no labels into RELAY.
- 17. verify matching isolation and revocation. Security regressions now include matching. Synthetic direct service tests cover revoked team access, private owner denial, suspended supplier counts, saved and current proof expiry at UTC midnight and zero fetch calls. No cache or provider transport.
- 18. cover buyer matching and supplier withdrawal. Production browser coverage includes keyboard inspection and comparison, simulated HTTP 503, retry, shortlist across reload and process restart, synthetic test-database withdrawal, stale refresh and rerun. Desktop and mobile Chromium restart fixtures serialize catalog edits. WebKit covers the buyer, supplier, intelligence and intent subsets.
- 18a. Isolate product limits and unsupported terms. M11 caught an incorrect coupling of order units to separately normalized capacity. Rules v2 restrict quantity bounds to the requested product, preserve preferred materials, keep unresolved ranges and unsupported terms open, and prevent contradictory totals or mismatched capacity units from passing.
- 19. measure candidate retrieval and evaluation. Completed both benchmarks after stopping a costly initial query. Materialized the seed set. Query counts were constant at three for the pipeline and nine for the full matching service. See matching.md for all distributions and limits.
- 20. Documented the Phase 06 contract, local demo, commands, results, assumptions and remaining limits in [matching](matching.md). The full offline gate passed frozen install, both database checks and migrations, two runner tests, lint, strict types, 206 unit tests, 66 PostgreSQL tests, both evaluations, the overlapping 89 + 31 security subset, production build and all 37 browser journeys. Total 309 with zero failures or skips. No external AI, hosted run, push, deployment or Phase 07 work. Further use requires fresh authorization and independent production review.
## Phase 07 · Scout

- 1. Verified 67ae169 with frozen install, native database checks and migrations, lint, strict types, 206 unit, 66 integration, 37 browser, 89+31 overlapping security tests, 38 Phase 05 checks and 36 Phase 06 examples. Gate tests include the exit-37 sentinel. See [audit and plan](scout.md).
- 2. address unresolved question coverage gaps. Tracing the unchanged fixture showed four omitted region checks (a,c,d,e) and two product checks (c,e). The four-item slice discarded them after prioritization. Keep every reference and group only within scope. All 45 unknowns must now be covered.
- 3. optimize measured large-catalog bottlenecks. Avoided snippet aggregation for seed IDs. Compared against the original Phase 05 results on eight probes, with all 25 seed slots, visibility, sparse fallback and evaluation caps retained. Three hits is the maximum possible at K=3 for four relevant labels.
- 03a. short-circuit only proven top retrieval ties. Independent correction after 03. Measured a regression from computing full-text vectors per claim. Reuse the original Phase 05 query and stop only for a provably unbeatable 25-way tie. The full search remains mandatory otherwise.
- 4. introduce inquiry and communication persistence. Migration 0009 adds eight tables for preferences, inquiry threads, revisions, approvals, deliveries, replies, scoped events and notices. Tested the 32-table Phase 06 upgrade and fresh repeat installation alongside older upgrades.
- 5. implement inquiry eligibility and planning. Resolve the live locked publication batch from the confirmed revision and run, then verify exact public reference and explicit supplier consent. Allow only scoped clarification for conflicts with real gaps.
- 6. implement targeted inquiry question intelligence. Bounded supplier questions preserve IDs, evidence references, answer types, dependencies, separate production and arrival and explicit deferrals.
- 7. implement structured inquiry builder and inquiry DNA. Canonical inquiry DNA uses existing sorted SHA-256 with revision, recipient and approval identity. Controlled wording edits cannot mutate confirmed terms.
- 8. implement inquiry disclosure guardian. Recipient projections are server-generated from an allowlist. City, deadline, specifications and budget require affirmative choices. Attachments and contact fields excluded.
- 9. implement immutable inquiry approval gateway. Atomic approval records bind actor, channel, participant, content and disclosure. Edits append a new draft and invalidate earlier approval. Live publication and authorization are rechecked.
- 10. implement inquiry lifecycle and campaigns. One thread per recipient and revision with named groups, a five-recipient limit under the workspace lock, explicit review, decline, close and cancellation transitions.
- 11. implement internal delivery infrastructure. The internal provider inserts the approved receipt and inbox pointer in the same transaction. The test-only provider has no external transport. No external channels registered.
- 12. implement durable idempotent delivery ledger. One ledger entry per approved revision. Reject unapproved dispatch, roll back interruption and return the same receipt on concurrent retries. Synchronous PostgreSQL delivery requires no worker or external outbox.
- 13. build supplier inquiry inbox. Supplier inbox service gates searches, paging, status and read markers to recipient managers. Only delivered projections are returned. UI integration follows with the shared command center.
- 14. implement structured supplier response studio. Typed answer states and validation guard private supplier drafts and append-only submissions. Concurrent identical request tokens reuse one response revision.
- 15. introduce nonbinding quotation drafts. One nonbinding order line with itemized integer minor units, inclusion flags, conditions, timing and validity. Missing mandatory charges remain unknown and supplier arithmetic is preserved.
- 16. implement response validation and provenance. Stored author, timestamp, inquiry revision, response number, original typed answer and conditions support reproducible normalization. Validate question identity, unit, product and currency before accepting response data.
- 17. implement response contradiction detection. Flag conflicting declarations, published exclusions, changed answers, arithmetic and impossible windows for targeted review. Preserve source revisions and avoid automatic overrides.
- 18. integrate inquiry-specific response evidence. Buyer-reviewed evidence appends a private evaluation event using Phase 06 aggregation and commercial comparators. Expired, withdrawn and contradictory evidence cannot establish compatibility.
- 19. implement procurement communication workspace. Participant-scoped event log with separately typed plain-text clarification and buyer reply. No impersonation, URL fetching or unrestricted new buyer messages. Shared UI follows.
- 20. implement reviewable follow-up intelligence. Follow-ups use the latest scoped reply, including conditions, conflicting declarations and approaching validity deadlines. New revisions require separate review and delivery. No automatic reminders.
- 21. implement inquiry command center and comparison. Connected planning, disclosure review, approval, dispatch, response studio, preliminary quotes, private conversations, paging, follow-ups and same-revision comparison through the shared shell and authenticated POST endpoint.
- 22. implement internal procurement notifications. Event-scoped notifications deduplicate by user and organization with live visibility checks, paging and read markers. No external notification provider.
- 23. implement supplier preferences and anti-spam controls. Versioned participation, category, region, order range, pause, notification and response preferences. Workspace and supplier locks protect dispatch quotas. Supplier managers can block a buyer.
- 24. implement inquiry history and authorized exports. Scoped JSON export, timeline and minimal transaction audits. Documented and tested shared thread deletion, including recipient access loss.
- 25. validate Scout authorization and disclosure boundaries. Extended security suite with cross-tenant, stale, malicious text, scope injection, disabled channel, membership loss and concurrent bypass tests. Reject unknown edit keys and expired supplier transitions.
- 26. implement Scout acceptance and evaluation laboratory. Added rollback-only four-supplier Scout lab, explicit non-redundancy and privacy checks, coverage denominators and local CI wiring. Complete gift-box declarations stay in domain fixtures, separate from actual public fields.
- 27. validate complete buyer-supplier inquiry journeys. Extended the actual production process restart journey with separate synthetic buyer and supplier sessions, opt-in, preview, approval, two deliveries and one approved follow-up, response draft recovery, revised answers, comparison and close.
- 27a. preserve scoped evidence across approved follow-ups. Corrective checkpoint after 27. Reconcile at most four delivered revisions. Superseded submissions cannot fill a later unknown, withdrawn rows stay excluded and the comparison shows prior declarations.
- 28. Measure ten Scout operations over 100, 1,000 and 10,000 synthetic inbox rows. The test target uses three warm-ups, twenty samples and savepoint rollback. Measure SQL calls separately from fixture setup and transaction management.
- 28a. Added a paginated activity stream scoped by authorized brief, revision and campaign. Replaced per-column detail requests with one bounded SQL comparison, retaining historical declarations without retrieving conversations. Added browser checks for both participants and direct denial tests.
- 28b. Exercise competing distinct approved inquiries at the last daily workspace slot. Preserve a private incomplete quotation draft, edited submissions, scope and prior totals in PostgreSQL.
- 29. Documented the implementation and limits in [Phase 07](phase-07.md), [workflow](scout.md), [evaluation](scout-evaluation.md) and [performance](scout-performance.md). The final offline gate passed frozen install, migrations and checks, runner tests, lint, TypeScript, 217 unit, 88 integration, 38 browser, the overlapping 100 + 52 security selection, all three evaluations and the production build. No push, deployment or Phase 08 work.
## Phase 08 · Offer intelligence

- 00a. Baseline at ee0f67a passed through production build. Browser run had 36 passes and two Chromium restart timeouts. Mobile showed a selected option with Apply disabled. Desktop had reached the withdrawal results. Require interactive workspace controls before selecting, check Apply readiness and leave both documents before server shutdown. Keep cookies, restart, assertions and original test timeout.
- 01. Verified ee0f67a and [term coverage](offer-intelligence.md). The original gate passed 217 unit and 88 database tests, 152 overlapping security tests, 38 intelligence checks, 45/45 matching and 28/28 Scout coverage, frozen install, checks, test migration, lint, strict types, build and the failure sentinel. Chromium restart timeouts left 36/38 in that run. The separate corrected restart group passed all three projects.
- 02. Defined strict v1 terms and scoped input contracts. Absent legacy fields remain unknown.
- 03. Structured pricing uses the existing immutable JSONB response, preserving historical nulls. Migration 0010 adds one partial unique index for buyer evaluation identity. Validate legacy rows, rollback and duplicate prevention only on the test target.
- 04. Extended Response Studio with structured amounts, inclusions, adjustments, dates, bands and consent to delivered scope. Preserved submitted originals and immutable corrections.
- 05. Derive current private Offer DNA from locked buyer, submission and publication records. Stable references invalidate corrected responses, without caching.
- 06. Checked integer extensions, currency precision, conversions and explicit all-unit or graduated tiers. Unsupported conversions require review.
- 07. Added line and fee contributions with trace, explicit rates and supplier total reconciliation. Covered A and B and one-paise differences.
- 08. Separated advances and refundable exposure from purchase cost. Uncertain reductions invalidate floors.
- 09. Shared strict and inclusive ceiling predicates with matching, preserving missing budgets and open endpoints.
- 10. Added evidence-linked commercial issue register, duplicate and arithmetic controls and explicit treatment of unresolved charges.
- 11. Recheck half-open expiry, supplier day boundaries, visibility and separate delivery obligations using an injected clock.
- 12. Group only identical confirmed scopes and rank exact eligible totals with stable ties. Hidden offers are omitted.
- 13. Compute private combined headroom, strict budget limit and one-paise price distinctions when the remainder is fixed.
- 14. Added buyer-only commercial draft generation through Scout with templated disclosure and no dispatch. Tested the exact freight request and isolation.
- 15. Append buyer-only idempotent matching decisions and preserve original confirmation under concurrent reruns and quote corrections.
- 16. Mounted private offer review on actual responses with trace, expiry, blockers and cost disclosures. Added scoped failure and refresh paths.
- 17. Whole-scope price ordering, three-card paging, private options and tied price explanations from the confirmed requirement.
- 18. Added buyer-only prior revision changes, safe percentage handling and fresh JSON and print review.
- 18a. Reused the price calculator in supplier preview, guarded contradictory declarations, deposit unknowns, missing conversions and fee aliases. Added permutation and increase invariants.
- 19. Tested foreign workspaces, dual-role switching, revocation, private exports, publication removal and concurrent withdrawal. Included pricing in the security suite.
- 20. Validated the unmodified 52+8 synthetic cases against assess and compare. Added ten separately labelled holdout orders, issue metrics, safe prompts and CI evaluation.
- 21. Extended the production restart journey through saved supplier terms, expired quote and correction, keyboard recheck, comparison and an unsent freight clarification.
- 21a. Refreshed Scout participation and buyer timezone before ranking. Tested a real three-supplier order, correction, threshold, opt-out and competitor isolation.
- 22. Measured warm synthetic pricing batches, indexed three-offer hydration, comparison and inbox paths with query counts and execution plans.
- 22a. Scoped the publication and policy joins with a locked lateral query. At 10,000 synthetic records median three-offer comparison fell from 117.008 to 28.023 ms. Selective inbox search still scans the workspace.

- 23. Documented Phase 08, the integrated run and remaining launch limits. Passed 234 unit, 99 PostgreSQL and 39 browser tests with 179 overlapping security checks, both migration paths, earlier evaluations, 52 quotations, eight groups and ten holdout cases. No real delivery, AI, push or deployment. See [offer guide](offer-intelligence.md).

## Phase 09 · Coalition planning

- 01. Verified Phase 08 at dbc3f51. All 372 tests and the earlier evaluations passed, including selective inbox profiling. See [plan](coalition.md).

- 02. Defined strict task ports, plan states, resource and quote references, plus exact bounded BOM rounding.

- 03. Proposed serial, assembly and parallel recipes from immutable constraints with optional preferences and a blocking coverage matrix.

- 04. Validated connected DAGs, typed material ports, backward quantity conservation and assembly ratios.

- 05. Separated approved product discovery from facility, process, specification, quality, yield and participation evidence.

- 06. Modeled cross-facility custody and acceptance with separate evidence for time, fee and responsibility.

- 07. Enumerated bounded whole and two-way integer allocations, with MOQ, lot, interchangeability and conservation checks.

- 08. Aggregated net planning-window capacity by shared pool and required explicit contiguous calendar slots.

- 09. Reused the Phase 08 calculator and validity rules per allocation. Kept explicit shared identities, deposits and unknown mandatory transfers separate.

- 10. Scheduled precedence and resource contention, tracing both ends of the critical path through final transit.

- 11. Bounded graph search by candidates, states, plans and time. Pruned impossible lots with an independent enumeration check and explicit cancellation.

- 12. Kept Pareto alternatives, stable equal objectives and eligible single-supplier plans separate from unresolved or conflicting results.

- 13. Persisted immutable plan revisions under the confirmed tenant key. Isolated task scopes from whole-order threads and tested upgrades from eleven migrations.

- 14. Resolved approved publications, matching scope, participation, confirmed buyer version and current Phase 08 offers inside the workspace transaction.

- 15. Added immutable evaluated snapshots, version races, authorized revalidation, archival, refresh and revision differences. Stale bodies stay private.

- 16. Added authenticated private planning, accessible recipe review, coverage, supplier filtering and explicit search.

- 17. Rendered actual allocations, charge provenance, deposit exposure, time bounds, custody and evidence gaps.

- 18. Added bounded side-by-side comparison, whole-order references, save, revision differences, refresh, archive and authorized export.

- 19. Bound unsent, recipient-specific Scout drafts to saved revisions and rechecked approvals, response quantities, declarations and withdrawal. Up to five tasks per draft operation.

- 20. Added an isolated fictional lab with serial, split, missing transfer and shared machine scenarios. No storage or messaging.

- 21. Added the synthetic specification runner, independent holdouts, 24 exhaustive allocation oracles, monotonicity and ordering checks. CI includes coalition evaluation.

- 22. Extended security selection and restart journeys to include membership revocation, withdrawal contention, bounded requests, keyboard comparison, unsent drafts and forced refresh. Reauthorized each comparison, retained a single-supplier reference in clipped displays and added per-assignment revision differences. Bounded restart operations after an intermittent mobile timeout.

- 23. Measured bounded search and 10k retrieval, compared three offers and retained substring search alongside an indexed exact-ID filter with the same visibility rules. Prioritized whole-supplier baselines before split traversal and retained provable partial budget failures.

- 24. Completed integrated validation on 7116f4b, with 257 unit, 105 PostgreSQL, 39 browser and 207 overlapping security tests, all evaluators and no reported skips. See [assumptions, measured limitations and launch blockers](coalition.md). The sanitized local ledger reconciles gates to commits. Stop here pending separate authorization.

## Phase 10 · Fulfillment simulation

- 01. Verified 96f2a8c, baseline gate, validator failure sentinel and source coverage. [Simulation guide](simulation.md) records schedule semantics and benchmark methodology.

- 02. Defined bounded versioned contracts and canonical inputs for fingerprints. Unknown time, capacity and cost remain explicit.

- 03. Resolved only current reviewed selections inside the locked workspace and revalidated publications, responses, confirmation and retrieval limits.

- 04. Projected assignment aliases and day offsets into ordered dependency events. Compared serial, parallel and single-source arrival against Phase 09.

- 05. Added half-open working windows, unioned outages, queue causality, restart and pause policies, local dates, overnight and DST checks.

- 06. Introduced the synthetic Ahmedabad graph, exact cutoff boarding and transfer acceptance checks. An hour of inspection delay misses hour 192 and moves arrival to 336.

- 07. Accounted for consumed lots, usable output, approved recovery, residual stock and scrap. Short shipments retain their own arrival only.

- 08. Implemented separate time, cost, quantity and mandatory checks with conflict precedence, provenance, exact boundaries and open ceilings.

- 09. Bound hypothetical delay, work, linked downtime, transit, loss and surcharge overlays to known aliases. Evidence gaps survive assumed values.

- 10. Replayed bounded release changes on the same graph. Distinguished immediate precedence float from observed arrival impact and exact additional fee tolerance.

- 11. Aggregated named joint cases using integer weights and nearest-rank arrival and completion statistics. Withheld quantiles for missing mass.

- 12. Added synthetic-only seeded xorshift32 sampling with unbiased bucket selection, explicit population and exact convergence reference.

- 13. Capped graph, event count, horizon, retained trace, trial count and batch size. Cancelled or incomplete runs have no commercial verdict.

- 14. Added tenant-bound immutable scenario revisions with request uniqueness and parent cascade. Tested only disposable installations, upgrades, rollback and deletion.

- 15. Added synchronous transactional replay, optimistic revision checks, idempotency and current-source checks before return. Cancelled work cannot save.

- 16. Added private Simulate fulfillment route, bounded same-origin POST, baseline, explicit disruption controls, refresh, cancellation and versioned save.

- 17. Added causal timelines, text tables, explicit assumption and sensitivity details and the isolated synthetic pickup and sampling laboratory.

- 18. Added same-clock rechecks of previously reviewed allocations and scoped whole-order windows, saved scenario history and weighted comparisons. Unmapped stresses stay separate.

- 19. Added fresh authorization on JSON and print actions, normalized provenance and explicit unsent task drafts through Scout. Tested non-delivery and disclosure boundaries.

- 20. Adapted all supplied assertions to actual engine, aggregation and database checks. Added independent hourly oracle, cross-zone and shipment holdouts.

- 21. Added role-race, cancellation rollback, foreign request and revoked projection checks to the overlapping security suites. No private shared cache.

- 22. Extended all four production restart journeys with a keyboard replay, saved comparison, causal pickup walkthrough, JSON download, print invocation and withdrawal. Print calls are intercepted and mobile is emulated.

- 22a. Corrected departure selection after calendar closures, restart uncertainty, component ratios, units and integer split allocation. Verified odd split joins and shortages.

- 22b. Made joint task edits available in the buyer form, printed scenario details and evidence gaps, and tested real three-selection reauthorization and withdrawal.

- 23. Measured isolated hydration, serialization, full protected requests, CPU replay and aggregate batches. Retained only aggregate inputs per trial and repeated the unchanged Phase 08 query benchmark.

- 24. Completed the integrated offline gate at 22c4091. Passed 286 unit, 113 integration and 39 browser tests, 243 overlapping security checks and all six evaluations. Recorded controls, benchmarks, remaining limitations and handoff in [the guide](simulation.md).

## Phase 11 · Alternative Finder

- 01. Verified main and Phase 10 history. Recorded the execution plan and isolated test baseline. See [Alternative Finder](alternatives.md).

- 02. Defined versioned, bounded settings, source and result contracts. The authoritative graph supplies immutable commercial, destination and quality requirements.

- 03. Resolved only reauthorized plans and optional saved simulations, with matching stamps and authorized lookup scope.

- 04. Separated mandatory failures, unresolved evidence, explicit approval and preferences. Missing independent certification blocks feasibility.

- 05. Mapped Phase 10 waits, failures and unresolved dimensions to targeted search categories.

- 06. Restricted discovery to current eligible Phase 09 options, applying buyer exclusions before enumeration.

- 07. Added directional material and component rules. Scoped responses can carry optional proposals without a verified flag.

- 08. Added process-specific compatibility, tooling, throughput and incremental terms. Added bounded optional alternatives to the task declaration form.

- 09. Added bounded quantity breakpoints for declared quantities, capacities, lot limits and balanced splits. Pair enumeration stays within a capped pool.

- 10. Replayed declared duration, pickup windows and transport charges on a projected copy through Phase 10. No route or capacity is reserved.

- 11. Built complete task rosters for participant additions, removals and redistribution, retaining dependency barriers and explicit pair-search limits.

- 12. Bound specification review to actor, revision, source and change. Approval never changes a confirmed requirement or promotes an unsupported plan.

- 13. Canonicalized allocation and proposal identity independently of input order. Buyer deltas expose scoped names and quantities.

- 14. Enumerated distinct single and joint changes breadth first with depth, expansion and candidate limits. Partial and cancelled work remain explicit.

- 15. Rebuilt complete coalition, cost, custody and capacity constraints before simulation. Scoped adjustments cannot override a failed buyer rule.

- 16. Replayed unchanged and selected saved stresses through Phase 10. Unmappable task or shared equipment changes remain unresolved.

- 17. Computed signed cost endpoints, full-order hours, units, queue and participant changes, added and removed dependencies and scenario results.

- 18. Ranked feasible candidates only. Used lower-is-better Pareto dominance, observed-range normalization and stable keys to break ties.

- 19. Added minimum-change burden and exposure dimensions. A 24-hour first-task shock is a diagnostic, separate from buyer-selected stresses.

- 20. Integrated deterministic explanations, source lineage, baseline changes, retained coverage and explicit no-result guidance. Limited total replay work to 512 per search.

- 21. Added immutable actor-private alternative revisions with scoped plan linkage, uniqueness and deletion tests on isolated PostgreSQL.

- 22. Recorded immutable selections, validated result references and configuration. Verified rollback after insert, concurrent retries and stale revision checks.

- 23. Connected the bounded no-store API. Recomputed saved results and checked exact source, selection and explicit change-review approval before writing.

- 24. Integrated reviewed plan and saved simulation entry points, bounded filters, cancellable requests, evidence cards, private revision restoration and explicit review controls.

- 25. Added side-by-side comparison and transparent strategy presets with measured impacts, dependency exposure and dominance explanations.

- 26. Used existing scoped Scout drafts with additional task questions, separate disclosure review, explicit action and replay protection. No messages sent by the finder.

- 27. Implemented audited authorized JSON and print records plus explicit advisory draft handoff for feasible candidates. No independent coalition draft state exists.

- 28. Added independently specified field expectations for all 52 acceptance families, including PostgreSQL access, staleness, approval scope and zero delivery. Integrated the offline evaluator into CI.

- 29. Added adversarial service, cancellation, malformed input, graph bounds and split property tests. Preserved all negative logistics checks and separated proposed deadline effects from binding verdicts.

- 30. Extended restart journeys with keyboard navigation, simulation selection, explicit cancellation, no results, ranking, print, export, private restoration, blocked handoff and scoped unsent drafts.

- 30a. Corrected missing equipment accounting, compared risk and named dependency changes with the source and verified repeatable advisory handoff on a synthetic response. Re-evaluated changed durations with every coalition calendar and hid results until edited controls are applied.

- 31. Benchmarked authorized end-to-end retrieval, 10–1,000 synthetic suppliers, mixed proposals, allocation, cancellation and bounded replays. Repeated unchanged simulation and 10,000-record inbox and comparison workloads.

- 32. Documented Phase 11 operating limits and migration 0013. Integrated validation passed 469 regressions (310 unit, 120 PostgreSQL, 39 browser), 273 overlapping security checks and 52 scenarios with 65 field assertions. No final gate failures or skips. Owner migration, hosted CI, physical accessibility, native print and calibration remain unverified.

## Phase 12 · Negotiation intelligence

- 01. Verified the Phase 11 handoff against 33 commits and 111 events. Recorded the offline implementation plan and isolated database baseline.

- 02. Defined strict negotiation-1 source pins, permissions, private limits, strategies and revision envelopes. Permission defaults to none.

- 03. Pinned current commercial source to the authorized whole-order inquiry, sent revision, response number and publication. Verified foreign actors and stale submissions are denied.

- 04. Normalized source schedules, tiers, extras, unknown obligations, contradictory totals and expiry through Phase 08.

- 05. Calculated exact cost endpoints, exposure, per-unit values and break-even differences. Discounted balances only with explicit timing and rate assumptions.

- 06. Kept private limits separate from aspirations. Applied the tighter of buyer and source boundaries including strict integer ceilings.

- 07. Compared retained, competing and Phase 11 fallback rows on common scope, feasibility, cost, risk and change burden. Included a defer option.

- 08. Classified leverage from eligible comparisons, volume evidence and explicit buyer flexibility with disclosure off.

- 09. Compared delivered unit costs within equivalent product and commercial groups. Reported exclusions, dispersion and small samples.

- 10. Separated confirmed, conditional and hypothetical agreement intervals. The live buyer interface can only supply hypothetical floors.

- 11. Described old and new terms, reciprocal interests, evidence and operational implications for ten issue types.

- 12. Generated single requests and multi-issue bundles deterministically from the buyer’s explicit changes. Empty permissions yield no proposal.

- 13. Bound concessions to a cumulative sequence, reciprocal requests, explicit approval dependencies and remaining capacity.

- 14. Grouped up to three distinct feasible frontier packages within the buyer’s absolute point tolerance. Withheld unsupported equivalence.

- 15. Bounded the strategy menu, canonicalized proposal identity by evidence and changes, suppressed duplicates and discarded cancellation results.

- 16. Repriced hypothetical terms without source edits. Preserved technical failures, uncertainty, minimum lots, capacity restrictions and approvals.

- 17. Replayed operational changes using Phase 10 at the observed whole-order boundary, with an independent one-day diagnostic. Pure price changes use no replay.

- 18. Bound alternative and stress selection to the authorized current plan and exact saved report. Rejected unrelated or missing pins.

- 19. Extracted the lower-is-better frontier, relative points and stable tie order. Excluded axes with incomplete evidence across eligible proposals.

- 20. Defined typed attributed observations, proposals, revision summaries, closure and approval records. No binding acceptance state exists.

- 21. Evaluated reported changes, omissions, conditions, conflicting fields and validity without inferring assent or authenticating the source.

- 22. Tracked buyer concessions, reported unit movements, distance, repeated or stalled proposals, round limits and reasons to hold or stop.

- 23. Integrated price, evidence, fallback, trajectory, simulation, scope and decision explanations. Ineligible proposals have no score.

- 24. Added scoped negotiation revisions and response integrity constraints in migration 0014. Checked empty installation and nine upgrade paths on disposable databases.

- 25. Rechecked immutable history digests, exact request retries and parent numbers inside the authorized transaction. Verified rollback and duplicate cancellation.

- 26. Integrated the same-origin, no-store API, actor-private sessions, fresh source checks, exact approval binding and manual response flow.

- 27. Linked authorized quotations to the buyer desk with offer and scenario selection, explicit objectives, private limits, cancellation, revision recovery and structured observations.

- 28. Compared original, shortlisted, equivalent and fallback options, no deal, ranking sensitivity, cash, delivery and reported movements using accessible text.

- 29. Added a strict static supplier-facing allowlist and exact-preview check for private unsent proposals or clarification. No Scout delivery operation exists.

- 30. Added private audited exports and explicit advisory handoff. Confirmed source preservation and exact request replay on a fully scoped synthetic quotation.

- 31. Added versioned offline expectations for 80 scenario families spanning exact cost, scope, limits, trade-offs, replay, response movement, privacy and handoff.

- 32. Enforced current preview heads, replay quantity limits and cancellation. Tested 32 money invariants, input abuse, revocation, buyer isolation and revision-bound approvals.

- 33. Exercised a real private synthetic response on desktop and mobile, including eligibility, equivalent packages with equal price and delivery weights, denial, cancellation, restoration, unsent preview, handoff and private export.

- 33a. Review found that pinning a plan alone omitted its baseline and stress results. Replayed those results, checked a saved search against them and excluded missing delivery evidence and zero-utility packages.

- 34. Measured synthetic negotiation stages, source resolution, multi-round analysis, cancellation and bounded work. Repeated prior comparison, substring, fallback and simulation workloads.

- 34a. Follow-up review found that the service did not forward explicit numeric capacity and that stop guidance left earlier choices eligible. Bound decisions to scoped evidence, blocked reuse after a stop and added non-binding volume questions.

- 35. Integrated negotiation evaluation into CI and completed regression, migration and security checks.

- 36. Completed the Phase 12 operator guide and linked it from architecture, authorization, privacy, database, test, roadmap, and offer documentation. Reconciled all local commits and validation evidence against the durable ledger.

## Phase 13 · Autonomous Discovery

- 01. Independently verified the Phase 12 handoff at `76ede37`, preserved the unrelated untracked `Phase 10/`, read the Phase 13 operating contract and recorded the execution plan and sanitized validation ledger. Baseline lint, typecheck, 337 unit tests, test database check and 130 PostgreSQL tests passed. The first sandboxed database check hit a local socket permission error; the approved isolated test-target rerun passed. The prior two timeout incidents remain without a confirmed root cause.

- 02. Added a fail-closed `relay_test` preflight to the integration command without changing sequential execution, the 20-second timeout, or retry behavior. Preflight and all 130 PostgreSQL tests passed in 80.87 seconds; both checkpoint runner failure tests passed. No timeout was reproduced. See [Phase 13 operating plan](phase-13.md).

- 03. Added strict versioned objective, task, run and result contracts with explicit source/capability allowlists, bounded resource budgets, integer-paise commercial limits and no client-controlled authority identity. Five contract tests, lint and strict type checking passed after correcting nested default handling.

- 04. Added deterministic objective normalization against authorized inquiry identity, source pins, quantity/unit, delivery and commercial boundaries. Unknown source facts remain explicit. Five tests, lint and strict typecheck passed after fixing a local identifier shadowing issue found by the first test run.

- 05. Added server-only discovery context resolution using the existing locked workspace and confirmed inquiry source. Actor and tenant are derived from application context; optional engine pins fail closed until a current source resolver is available. Integration suite passed 131 tests, including cross-tenant and forged identity denial; lint and strict typecheck passed.

- 06. Added the fail-closed policy decision layer. Cancellation, authority, tenant, capability/source grants, data access, commercial boundary, approvals, evidence, freshness and budget are independently enforced; only `allowed` executes. Fourteen policy tests, lint and strict typecheck passed.

- 07. Added a closed registry of twelve typed discovery capabilities with input/output contracts, permissions, source categories, effects, budget estimates and cancellation/failure semantics. Arbitrary SQL, URLs, commands and dynamic registration are rejected. Three registry tests, lint and strict typecheck passed.

- 08. Added canonical task construction with stable injected-hash IDs, typed registry input validation, dependency-based readiness and immutable attempt limits. Object key ordering is normalized; unsupported input and duplicate dependencies fail. Three tests, lint and strict typecheck passed.

- 03a. Corrective review bound all optional intelligence source IDs to explicit revisions, preventing unversioned or stale pins. The complete discovery domain test set passed 31 tests and the PostgreSQL source-context test passed; lint and typecheck passed. Earlier parser failures were recorded in the ledger and corrected.

- 09. Added deterministic category-based decomposition, dependency wiring, task deduplication, comprehensive coordination and explicit omission reasons for denied sources/pins/budgets. Three tests, lint and strict typecheck passed after aligning assertions with source-policy precedence.

- 10. Added deterministic dependency-aware scheduling with cycle/dangling/self-reference rejection, stable ready batches and explicit success/failure propagation. Three planner tests, lint and strict typecheck passed.

- 11. Added monotonic atomic resource reservations across task, step, candidate, graph and nested simulation/alternative/negotiation budgets, including elapsed-time limits. Nine governor tests, lint and strict typecheck passed after fixing one lint warning. Cancellation/time enforcement is cooperative between synchronous tasks.

- 12. Added the bounded deterministic execution loop with immediate policy revalidation, parent budget reservation, output schema validation, dependency blocking, cancellation and explicit partial termination. Five orchestrator tests, lint and strict typecheck passed.

- 13. Added current-authorized inquiry and approved supplier snapshot adapters using the existing tenant transaction and bounded SQL discovery path. Projected only public supplier claim fields and omitted contact/private descriptions. The integration adapter test and three registry tests, lint and typecheck passed after replacing a generic unknown schema with the precise input contract.

- 14. Integrated supplier discovery with the existing Phase 06 deterministic candidate evaluator and ordering. Mandatory failures and unknowns remain visible; only all-mandatory-pass candidates are compatible. The PostgreSQL adapter scenario, lint and strict typecheck passed after cleanup of one unused binding.

- 15. Added bounded published manufacturing graph projection for suppliers, claims, processes, products, materials and explicit upstream declarations. Snapshot provenance and freshness are preserved; stale claims never become supported declarations. Three graph tests, lint and strict typecheck passed.

- 16. Integrated the existing bounded coalition planner in read-only preview/search mode. Results are labelled nonbinding hypothetical opportunities with unresolved or conflicting evidence retained. The synthetic PostgreSQL test confirmed no plan revision was written; lint and strict typecheck passed.

- 17. Added typed opportunity extraction for compatible claims, material evidence gaps, hypothetical coalitions, simulation risk and commercial review. Unconfirmed charges do not yield amounts or savings; confirmed amounts remain paise. Three tests, lint and strict typecheck passed.

- 18. Added a sanitized bounded evidence graph with hashed source references, revisions, support/freshness states, contradiction and derivation edges. Raw references and claim text are excluded; absent expiry remains unknown. Three evidence tests, lint and strict typecheck passed.

- 19. Added evidence-gap intelligence for mandatory unknowns, repeated candidate gaps, disputed and stale claims, and retrieval truncation. Next-capability recommendations respect objective permission and no communication is sent. Three tests, lint and strict typecheck passed after disambiguating a test assertion.
- 20. Added transparent next-task prioritization using uncertainty reduction, decision impact, success likelihood and estimated cost. Denied, stale, dependency-blocked and approval-gated tasks are excluded; duplicate identities are handled deterministically. Three tests, lint and strict typechecking passed. The score is a heuristic and has not been calibrated against production outcomes.
- 21. Added hypothesis evaluation over claim keys and evidence metadata. Strong current support can establish a claim; self-declared or historical evidence stays provisional, and contradictory evidence remains visible. No source text is evaluated. Three tests, lint and strict typechecking passed.
- 22. Added evidence-linked adaptive replanning. New tasks require newly observed evidence references and remain within the objective, capability grant, dependency graph and task/revision limits. Existing tasks are preserved; repeated evidence returns no progress. Three tests, lint and strict typechecking passed.
- 23. Integrated the existing deterministic Phase 10 simulator using an exact source revision pin and parent simulation budget. Cancellation and invalid scenarios discard partial results. Three integration tests, lint and typechecking passed after correcting an invalid synthetic task reference found by the first test run.
- 24. Integrated the bounded Phase 11 Alternative Finder over a validated, revision-pinned study and capped the engine evaluation budget by the parent allowance. Cancellation discards partial results. Three integration tests, lint and typechecking passed after a malformed-study boundary test prompted sanitized invalid-state handling.
- 25. Integrated Phase 12 negotiation analysis over validated private buyer inputs. Parent limits constrain both evaluation and simulation counts; returned discovery summaries omit buyer strategy values, terms and fallback details. Three tests, lint and typechecking passed after correcting callback typing and excluding an unvalidated optional Phase 11 report.
- 26. Added bounded cross-engine composition for simulation, alternatives and negotiation projections. It preserves assumption conflicts, missing engines, cancellation and evidence references; duplicate findings do not override contradictory statuses. Three tests, lint and strict typechecking passed after a status-union narrowing fix.
- 27. Added canonical finding classification, bounded evidence merging and deterministic deduplication. Conflicting statuses remain explicit with per-status evidence; unknown observations do not erase established support. Three tests, lint and strict typechecking passed after type-narrowing corrections.
- 28. Added weighted multi-objective ranking and Pareto fronts using paise costs, delivery days, evidence and risk. Unknown, conditional, infeasible or mandatory-evidence-incomplete candidates are excluded. Three tests, lint and strict typechecking passed.
- 29. Added objective coverage and explicit termination reasons. Mandatory unknowns prevent satisfaction; incomplete capabilities and search coverage remain visible, with distinct policy, budget, cancellation, stale and execution outcomes. Three tests, lint and strict typechecking passed.
- 30. Added tenant and actor scoped objective/run persistence with immutable revisions, request idempotency, source-stamp checks and terminal-only run storage. Migrations 0015–0016 applied to the isolated test database only. Two PostgreSQL integration tests, lint and strict typechecking passed after the ledgered SQL, lint and typing fixes. Owner development DB remains unmigrated.
- 31. Bound run persistence to the execution source stamp and tested stale-run denial, terminal-state enforcement, post-insert cancellation rollback, idempotent retry and concurrent revision conflict. Isolated database preflight, PostgreSQL test, lint and typecheck passed.
- 32. Added the authenticated buyer initiated discovery service and route for open, save, run and view. It resolves fresh workspace scope on each call, persists only terminal bounded runs, and returns idempotent results without enabling background or external execution. Test database preflight, three PostgreSQL integration tests, lint and typecheck passed. The socket denial in sandbox and permitted test-only rerun are recorded in the durable ledger.
- Corrective review after 32: require writer authorization for saving objectives and running discovery; added viewer-denial assertions. Validation and commit are recorded separately.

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

## Phase 14 · Persistent Intent and Background Jobs
- 01. Verified Phase 13 history and test inventory. See [execution record](phase-14.md).
- 02. Bound schedules to typed Phase 13 objectives, explicit refresh policy and finite windows. Reject caller identity and unknown payload fields.
- 03. Only draft activation or explicit paused resume grants authority. Archive is terminal. Every definition change requires review.
- 04. IANA local previews round-trip adjacent offsets, skip gaps and use the earlier fold. Intervals stay anchored to inclusive start.
- 05. Migration 0018 adds seven tables, due and recovery indexes and database-enforced occurrence uniqueness. Existing objectives remain inactive.
- 06. Creation and edits verify the exact current actor-owned objective. Idempotency binds the full payload and stale generations fail.
- 07. One indexed admission per transaction, validated by injected rollback and two racing sessions. Catch-up follows next.
- 08. Two-hour grace, one pre-grace range marker, busy slot suppression and tenant rotation. Verified manual replay, downtime, pause and offline backlog.
- 09. Two competing clients yielded one 60-second lease. Only a matching unexpired owner extended it.
- 10. Validated rollback after final writes, completion and replay against one immutable run. Semantic notices follow at checkpoint 20.
- 11. Bounded recovery scans, three attempts with capped jitter and explicit single recovery into a fresh manual occurrence. Stale completion and failure refused.
- 12. Real CLI loop received SIGTERM and restarted cleanly without duplicate enqueue. Worker performs recovery only until the guarded engine adapter lands at 16.
- 13. Current role, membership, account disable switch and pinned saved objective checked at admission, claim and guarded writes. Denial transitions to review with no result.
- 14. Rejected a replaced quote at claim and an unpublished supplier at publication. Refresh remains limited to authorized Phase 13 projections.
- 15. Tenant concurrency and hourly frequency and step ceilings cover retries and manual requests. A lost attempt retained all 64 units, a completed attempt settled to one.
- 16. The guarded worker executes Phase 13 in autocommit reads with a fresh capability check. Only the fenced scheduled outcome is authoritative. CLI loop and single attempt connected.
- 17. Synthetic scheduled portfolio validates one eligible quotation, weighted headroom, six nested simulation charges, one alternative and one negotiation with unchanged scope.
- 18. Validated pause, edit, archive, cancel and emergency stop against live owners and the completed-first case. A lost cancellation returns conflict and preserves completion.
- 19. Compared stable finding IDs and mandatory checks independently of row order and timestamps. Partial scans and absent rows cannot prove loss. Verified 100 reorderings.
- 20. Six scheduled publications and replays verify alert suppression, recurrence, last complete baseline and owner-only acknowledgment.
- 21. Owner-filtered history revalidates evidence and suppresses inaccessible results. Synthetic 30-day cleanup preserved lease ownership, audit keys and deduplication.
