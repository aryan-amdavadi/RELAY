# Phase 06 · Buyer matching

## Field contract before implementation

Match a confirmed revision to one approved passport claim at a time. Never read the private capability graph for buyer decisions. The authoritative sources are revision.snapshot with its confirmation record and the active passport.publicView. Rebuild derived projections from those sources. Conditional, stale, disputed or contradictory support needs review. A current, scoped exclusion can establish failure. Unknown mandatory fields stay in the decision.

| Buyer term and applicability | Authorized normalized observation | Failure | Unknown or limitation | Test focus |
|---|---|---|---|---|
| Product, category, construction | Explicit products and process support on this claim. Category is retrieval context. | Explicitly excluded product or scoped denial | Different text alone, inferred category, related process | M13, misleading keyword |
| Quantity and unit | min, max, unit. Whole counts, normalized measurements and documented pack conversions only | Outside firm bounds or invalid exact multiple | Missing bound, unknown range intent, unit mismatch. No published batch multiple | M08–11, range |
| Material, GSM and thickness | Exact materials and limits | Named exclusion or explicit incompatibility | Unlisted materials. No public thickness or GSM ranges. No substitution | M12, conversion |
| Dimensions, tolerance, finish, quality and color | Typed length intervals in normalized units when available. Published customization and limits only for explicit terms | Outside a firm interval or exact exclusion | Dimensions, orientation, quality and tolerances absent from current public schema | Unit and rotation |
| Printing, method, artwork, personalization and customization | Claim process, customization, personalization, execution, conditions and limits | Explicit exclusion, or outsourced-only against in-house mandate | Generic logo, missing substrate, conditions, unclear execution, unpublished artwork workflow | M14–18, M28 |
| Required and excluded processes, packaging and dependencies | One coherent public process. Typed workflow edges only in isolated inputs | Required dependency denied or unavoidable prohibited process | No public graph links, truncated or cyclic dependencies | False union and cycle |
| Destination and restrictions | Opted-in service regions and structured coverage per destination | Explicit refusal of applicable service | Factory, nearby text, withheld area or missing delivery mode | M19–20, two cities |
| Required production capacity | Scoped net quantity over agreed window. Passport only provides an optional availability label | Fresh firm upper bound below demand | No public remaining units, commitments, pools or schedule | M21–22, shared pool |
| Deadline, production, dispatch, approval and event | Civil date in buyer zone or instant with applicable arrival interval | Earliest after inclusive limit or outside strict limit | Free-text lead, dispatch alone, missing schedule, transit or straddling interval | M23–25 |
| Mandatory budget | Integer minor units, currency, buyer operator and total or per-unit basis | Comparable total or established mandatory floor exceeds ceiling | No public prices, costs, currency or all-in basis. Never derive from buyer amount | M01, M03–07, M29 |
| Verification when required | Approved scope, state and until date evaluated at read time | No technical contradiction from proof alone | Missing, revoked, stale, wrong scope or short validity | M26–27, M35–36, midnight |
| Preferences, explicit exclusions, other constraints | Same claim's exact declarations only. Preferences influence order only | Positive proof of a prohibited term being unavoidable | Unhandled or ambiguous mandatory fact preserved as an open check | M02, preference invariants |
| Multi-line scope | Separate line checks plus joint resource, budget and arrival checks | Firm shared bottleneck | Intent schema has no explicit workflow allocation or line binding | Shared capacity and unknown joint support |

## Plan and validation

Use pure TypeScript and Zod under src/domain/matching. Resolve existing workspace access, revision identity and live eligibility in src/server/matching. Reuse Phase 05 retrieval signals and include sparse publications. Store run metadata, reason codes and references, plus revision-specific shortlist keys in PostgreSQL. Re-evaluate on reads. Integrate into the confirmed requirement view and preserve the guest and supplier boundaries.

Run the fail-closed checkpoint runner with targeted Vitest groups, TypeScript and Playwright as appropriate. Final gates include frozen install, migrations and database checks, lint, typecheck, unit and integration suites, both evaluations, security tests, production build and browser restart. Use synthetic data and disabled external processing throughout.
