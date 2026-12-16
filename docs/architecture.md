# Phase 01 architecture

One Next.js App Router application serves a statically rendered route with an interactive buyer workspace. React owns only the draft, sample mode and local interaction state. Evaluation runs synchronously on valid input. No cached recommendation can outlive a changed or invalid draft.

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

The original sentence is a source record. The structured controls govern the comparison. Editing the description, quantity, destination or printing changes quote coverage. The engine treats the previous terms as unknown and the UI withdraws the sample quotes. A manual draft never receives fictional quotes, even if all fields match the example. Future interpretation must produce a reviewable draft before evaluation.

Day zero is fixed at buyer approval of the premium sample with print-ready artwork. Days are integer calendar days to arrival, including the deadline. There is no wall-clock, date or dispatch conversion. Manual briefs inherit no approval assumptions.

INR inputs accept plain digits or Indian grouping and up to two decimals. The domain converts digit strings to safe integer paise, checks positivity and formats with en-IN grouping. “Under” means strictly less. “Up to” allows equality. The quoted total must include setup, applicable printing, tax and delivery. An incomplete total cannot establish affordability.

## Decision contract

`evaluateOffer(requirement, offer)` validates both records. For scope, total, arrival and printing it returns the expected and observed values, evidence basis, status and explanation. A missing mandatory fact requires confirmation. Any confirmed failure takes precedence. Only an all-pass result is feasible.

`compareOffers` preserves all evaluations and ranks the feasible subset by ascending total, arrival and stable ID. The first ranked entry is recommended, or null when empty. Presentation sorting cannot change eligibility. All supplier statements are synthetic fixtures, including the unknown printing capability. The app does not infer supplier facts, store data or call external services.
