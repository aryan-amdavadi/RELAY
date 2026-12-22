# RELAY architecture

One Next.js App Router application serves a statically rendered route with an interactive buyer workspace. React owns the draft, sample mode, in-memory revisions and local interaction state. Evaluation runs synchronously on valid input. No cached recommendation can outlive a changed or invalid draft.

| Path | Responsibility |
| --- | --- |
| `src/app/` | Route, layout, global styles, manual and example modes |
| `src/components/ui/` | Accessible native dialog with labelled title, close control and keyboard dismissal |
| `src/features/requirements/` | Editable request and structured fields with associated errors |
| `src/features/offers/` | Sorting, status, evidence and copy-only follow-up |
| `src/domain/` | Zod validation, money, constraints, ranking and colocated Vitest tests |
| `src/demo/` | Synthetic requirement and supplier quotes |
| `public/` | Local gift-box illustration |
| `tests/e2e/` | Production buyer journeys with Playwright |
| `.github/workflows/` | Frozen install, validation and production browser checks |

## Input boundary

The original sentence is a source record. The structured controls govern the comparison. Editing the description, quantity, destination or printing changes quote coverage. The engine treats the previous terms as unknown and the UI withdraws the sample quotes. A manual draft never receives fictional quotes, even if all fields match the example. The Phase 02 compiler produces a separate reviewable draft.

Day zero is fixed at buyer approval of the premium sample with print-ready artwork. Days are integer calendar days to arrival, including the deadline. The demo never uses the wall clock. The independent compiler resolves dates from an injected reference instant. Manual briefs inherit no approval assumptions.

INR inputs accept plain digits or Indian grouping and up to two decimals. The domain converts digit strings to safe integer paise, checks positivity and formats with en-IN grouping. “Under” means strictly less. “Up to” allows equality. The quoted total must include setup, applicable printing, tax and delivery. An incomplete total cannot establish affordability.

## Decision contract

`evaluateOffer(requirement, offer)` validates both records. For scope, total, arrival and printing it returns the expected and observed values, evidence basis, status and explanation. A missing mandatory fact requires confirmation. Any confirmed failure takes precedence. Only an all-pass result is feasible.

`compareOffers` preserves all evaluations and ranks the feasible subset by ascending total, arrival and stable ID. The first ranked entry is recommended, or null when empty. Presentation sorting cannot change eligibility. All supplier statements are synthetic fixtures, including the unknown printing capability. The guest comparison does not infer supplier facts, store data or call external services.

## Phase 02 flow

| Module | Responsibility |
| --- | --- |
| `src/domain/procurement/` | Field keys and six category rule sets |
| `src/domain/intent/` | Pure extraction, schema checks, source mapping, privacy flags, clarification, conflicts, revisions and conversion |
| `src/features/intent/` | Editor, source highlighting, review, summary and revision comparison |
| `src/demo/intent-examples.ts` | Six synthetic composer options |
| `src/server/intelligence/` | Isolated asynchronous provider interface and validation boundary |

The composer calls the pure deterministic compiler in the browser. It never imports server providers. Review state depends on the original text, a fixed creation instant and explicit buyer corrections. Revisions recompute derived amounts, eligibility and questions. Only a buyer action on a ready brief can confirm it.

The adapter returns the entire confirmed intent plus a Phase 01 projection where representable. A range, estimate, unit budget, non-integer quantity or unsupported time window can leave that projection null. Extra mandatory terms and exclusions travel as unchecked constraints. They prevent feasibility even when all basic checks pass. The original sample remains a separate quote source. No manual or analyzed brief receives the demo quotes.

## Phase 03 private workspaces

The static guest route remains separate from dynamic authenticated pages. Next.js server components authorize page reads. Same-origin route handlers authorize state changes. Client components receive scoped view data and submit typed actions. Zod validates commands. The server reconstructs intent from text and trusted historical records.

| Location | Responsibility |
| --- | --- |
| src/app | Dashboard, requirements, drafts, activity, team, settings, access pages and API routes |
| src/features/auth and src/features/workspaces | Sign-in forms, shell, draft editor, library, controls and persisted review |
| src/domain/workspaces | Role and ownership policies |
| src/domain/procurement/suppliers.ts | Capability input contract and evidence validity |
| src/server/auth and src/server/db | Better Auth, Drizzle, pool lifecycle, schema and migrations |
| src/server/services | Transactional authorization, teams, settings, procurement, feed and suppliers |
| scripts and tests/integration | Local database tooling, synthetic fixtures and real PostgreSQL validation |

Supplier profiles are tenant-owned and private by default. Capability records retain service, materials, bounds, units, lead-time basis, region, customization, capacity notes and observation windows. Evidence has provenance, a verification method and bounded metadata. The manager-only repository rejects self-assigned independent verification. Future-dated evidence is unknown and expired evidence is not current. Historical fulfillment never establishes present availability. Phase 03 included no discovery, public supplier UI or external outreach.

## Phase 04 supplier intelligence

One Next.js application, PostgreSQL and the existing session and workspace transaction serve buyers and suppliers. A managed supplier belongs to one organization. The portal renders authorized server-side data. Client forms submit scoped, versioned actions to the workspace API. A separate streaming route handles private evidence. Server services use Drizzle on the same transaction client and parameterized SQL for joins, locking and catalog filters. No additional database or service is required.

| Source | Responsibility |
| --- | --- |
| src/app/supplier, suppliers, supplier-demo and review | Manager portal, opt-in catalog, fictional lab and scoped reviewer desk |
| src/features/suppliers | Forms, graph explorer, production views, vault and passport summaries |
| src/domain/suppliers, capabilities and capability-graph | Identity, [taxonomy](capability-taxonomy.md), [specification](capability-schema.md), [compiler](capability-compiler.md), [graph](capability-graph.md), coverage and projection rules |
| src/domain/capacity and evidence | [Production planning](capacity-intelligence.md), [calendar](availability-calendar.md), [freshness](capability-freshness.md) and decisions |
| src/server/services and src/server/db | Transactions, [resources](production-resources.md), immutable revisions, [publication](capability-passport.md), [catalog](supplier-discovery.md) and [moderation](supplier-moderation.md) |
| src/server/storage and src/app/api/evidence | [Attachment storage](evidence-vault.md), validation and authorization |
| src/demo/supplier-fixtures.ts and scripts/benchmark.ts | Separate fictional lab and rolled-back test measurements |

Supplier records remain authoritative. Graph projections are derived per request. Buyer discovery reads the approved snapshot only. Claim support, publication, verification scope and current availability remain independent. Phase 04 did not introduce matching, coalition planning, external AI calls or commerce infrastructure.
## Phase 05

The [intelligence gateway](intelligence-gateway.md) adds a separate, review-only interpretation path and PostgreSQL lexical retrieval to the same application. The authority boundaries remain the private workspace transaction, immutable revisions and explicitly approved publication pointer. See [implementation and validation](phase-05.md).

## Phase 06

The confirmed requirement view mounts `src/features/matching`. Its POST handler at `/api/matching` reuses the workspace transaction. In `src/server/matching`, sources resolves the confirmed snapshot and authorized passports, pool retrieves and batches them, map projects applicable facts, service revalidates decisions and records stores references. `src/domain/matching` owns typed comparisons, aggregation, question selection and change explanations. It takes a clock explicitly. Neither AI nor semantic similarity decides a check. See the [field matrix and lifecycle](matching.md).
## Phase 07

[Scout](scout.md) extends the confirmed match view and workspace shell. The server page reads scoped data. The POST handler dispatches strict command schemas within the existing locked workspace transaction. Domain code computes coverage, disclosure, quotation arithmetic, response evidence and deterministic rechecks. The service layer owns authority, fresh publication resolution, approval, the unique receipt and audience-filtered histories. The recipient’s inbox advances in the same transaction as the ledger. No external worker, model or third-party communication is involved.

Evidence flows from published facts to matching, through an individually approved request to a private supplier response, and into a separately reviewed evaluation event. There is no write path from that evaluation into a confirmed brief, public supplier record, order or payment.

## Private offer review

See [Offer intelligence](offer-intelligence.md). The Scout POST boundary resolves the session and expected workspace. The projection takes the current confirmed intent and revision, eligible publication, delivered disclosure and latest active reply in the same transaction. It binds the source and pricing policy versions, scopes the price inputs and calls the pure pricing modules. Report, export, clarification and explicit reevaluation share this projection. The browser receives a buyer view without actor records, private supplier drafts or delivery tokens. Response Studio calls the same amount calculator with only disclosed inputs. There is no provider, result cache, background acceptance or write to a supplier passport.

## Coalition planning

See [the Phase 09 implementation guide](coalition.md). The private page delegates to a no-store POST handler. In one workspace transaction, the coalition service projects the current confirmed revision, published capability seeds, Scout policies and authorized task evidence. Pure TypeScript builds the DAG, propagates integer demand, checks scope, schedules work, evaluates pricing and compares bounded alternatives. Saving appends a new snapshot. The client cannot supply prices or declarations to the planner. The isolated lab uses its own fixed fixtures.

## Phase 10 · Fulfillment simulation

The [simulation engine](simulation.md) projects scoped Phase 09 allocations and Phase 08 delivered prices into a pure TypeScript event model. Deterministic calendar, flow, sensitivity and aggregation functions sit under `src/domain/simulation`. Protected source resolution, comparison, transactional history and exports live under `src/server/simulation`. The buyer route uses one bounded same-origin POST. The isolated synthetic lab runs locally with versioned finite sampling. There is no scheduler daemon, outbound adapter or replacement search.

## Phase 11 · Alternative Finder

[Alternative Finder](alternatives.md) resolves current plan and simulation sources through the existing private workspace. Pure bounded enumeration, coalition evaluation, Phase 10 replay and Pareto ranking live in `src/domain/alternatives`. The server rechecks source stamps and generates actor-scoped immutable analysis records. React consumes the validated report. Supplier proposals are directional assertions. The only handoff is an advisory record.

## Phase 12 · Negotiation Intelligence

[Negotiation](negotiation.md) uses the current pricing projection and optional reviewed plan, simulation and Alternative Finder pins. The server validates access and stamps on both sides of deterministic evaluation. Domain modules accept a hash function and cancellation predicate. They operate on copies and produce bounded comparisons. Private history stores validated inputs, provenance and result fingerprints. Restore reconstructs results. A handoff appends a buyer advisory record only.

## Phase 13 · Autonomous Discovery

The [operating guide](discovery.md) describes the private buyer workflow. The discovery endpoint resolves the confirmed requirement and optional pinned sources inside a locked workspace transaction. It checks the saved objective, evaluates policy, reserves resources and executes finite local tasks. Approved snapshot relationships, hypothetical allocations and scoped engine summaries flow into a revisioned result. Migrations 0015–0017 preserve append-only objective and run history. The UI reauthorizes exports, drafts and advisory review links separately.

[Autonomous Discovery](phase-13.md) defines request-scoped goal decomposition across a typed allowlist of local RELAY capabilities. Objective policy, authority, budgets and source revisions bound every task. Deterministic domain code plans and evaluates work; the authorized service resolves tenant data and persists private revisions. Findings preserve provenance and uncertainty. Reports and handoffs are advisory and cannot dispatch Scout messages or create commercial commitments.

## Phase 14 · Persistent discovery

A watch references an immutable approved definition. PostgreSQL owns the schedule cursor, occurrence deduplication, fenced attempts, operation state, idempotent buyer receipts and one private publication per job. No broker, automatic enrollment or external provider is required.
