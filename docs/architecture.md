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

`compareOffers` preserves all evaluations and ranks the feasible subset by ascending total, arrival and stable ID. The first ranked entry is recommended, or null when empty. Presentation sorting cannot change eligibility. All supplier statements are synthetic fixtures, including the unknown printing capability. The app does not infer supplier facts, store data or call external services.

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

Supplier profiles are tenant-owned and private by default. Capability records retain service, materials, bounds, units, lead-time basis, region, customization, capacity notes and observation windows. Evidence has provenance, a verification method and bounded metadata. The manager-only repository rejects self-assigned independent verification. Future-dated evidence is unknown and expired evidence is not current. Historical fulfillment never establishes present availability. No discovery, public supplier UI or external outreach is enabled.
