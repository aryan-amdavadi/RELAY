# Phase 08 · Offer intelligence

## Source audit and implementation sequence

Verified main at ee0f67a, 33 commits after 67ae169. The supplied Phase 8/ directory is excluded from staging. The validation ledger is local at .relay/phase08-validation.jsonl. It records runs against their original HEAD and records the resulting hash separately. No Phase 07 transcript has been reconstructed.

1. Preserve submitted Scout JSON and extend the typed quote with optional structured terms. Keep old missing information unknown. Test both database installation paths against synthetic records.
2. Resolve buyer authority, confirmation, sent inquiry and latest response inside the workspace transaction. Read the current eligible public passport. Project only authorized evidence. Implement pure checked arithmetic, cost bounds, commercial issues, timing and comparison.
3. Connect private thresholds, reviewable question drafts and explicit matching reevaluation. Add buyer review, change history, exports, print and supplier previews. Keep real communications and AI off.
4. Run isolation and race tests, the supplied corpus, independent cases, responsive restart journeys, synthetic measurements and all earlier gates.

## Phase 07 field coverage

The source chain is confirmation → matching run and current passport → approved inquiry_revision and inquiry_delivery → inquiry_response.payload → quote. The response actor is a supplier manager. The buyer may read submitted statements on an authorized brief, never the private supplier draft. The seller receives the approved projection and its own reply only. A private buyer calculation or threshold must never be written to a shared event. References below are relative to the immutable submission unless otherwise indicated.

| Source and actor | Unit and scope | Inclusion, fallback and reason | Visibility and evidence |
|---|---|---|---|
| Inquiry reference, revision, sent, recipient, profile, publication, target and visible fields, approved by buyer | Confirmed brief, intended supplier, question and disclosed fields | Stale scope or hidden publication blocks use. REVISION_CHANGED, NOT_VISIBLE | Internal joins only, participant projection per Scout. Integration tests |
| Response id, actor, inquiry, number, revision, created, request, supplier | Submission and UTC instant | Latest active submission only. WITHDRAWN, SUPERSEDED | Buyer sees authorized response references and times. No token or actor account in comparison. Integration tests |
| answers[].id, state, value, condition, evidence, supplier | Typed according to delivered question, minor units for money, civil arrival dates | Unknown and conditional claims do not establish a match. TECHNICAL_UNKNOWN, CONDITION_OPEN | Shared submitted declarations. Scout scope and matching tests |
| limitations and validThrough, supplier | Entire reply, inclusive UTC day per Studio | Preserve limits, expire at end of day. EXPIRED, CONDITION_OPEN | Shared. Validity tests |
| quote.line, quantity, unit, currency, supplier | One order line and declared currency | No proration or FX. SPEC_MISMATCH, QUANTITY_MISMATCH, CURRENCY_MISMATCH | Shared. Scope and currency tests |
| unitPrice, base, supplier | Minor units per quoted unit and extended line | Reconcile both where present. No invented base. TOTAL_MISMATCH, UNPRICED_MANDATORY | Shared. Calculation tests |
| setup, customization, packaging, tax, shipping, other, supplier | Legacy separate mandatory order components in minor units | Null stays unresolved. Included portions require explicit treatment. UNPRICED_MANDATORY | Shared. Charge coverage tests |
| taxIncluded, shippingIncluded, supplier | Inclusion in legacy stated total | UNKNOWN or NO cannot prove a complete delivered price. No tax policy inference. | Shared. Legacy and inclusion tests |
| optional, supplier | Minor units, unselected optional amount | Kept separate. OPTION_EXCLUDED | Shared statement, buyer selection private. Scenario tests |
| total, supplier | Minor units for whole order | Preserve stated value, compare to recomputation. TOTAL_MISMATCH or RECONCILED | Shared source, private reconciliation. One-paise tests |
| production, transit, earliest, latest, supplier | Days and civil dates for order | Dispatch alone cannot prove arrival. ARRIVAL_UNKNOWN, ARRIVAL_LATE | Shared declarations. Timing tests |
| validUntil, conditions, exclusions, supplier | Legacy date and original text for whole quote | No timezone inference for ambiguous legacy expiry. CONDITION_OPEN or missing validity | Shared. Validity and legacy tests |
| Derived budget, fit, order, questions and thresholds, buyer service | Same confirmed scope and evaluation instant | Separate exact, bounded, open, review and withheld results | Private. Evaluation, revocation and export tests |
