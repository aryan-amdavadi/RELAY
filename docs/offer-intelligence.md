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

## Review a price

Start from the repository root with Node 22.18, pnpm 11.18 and local PostgreSQL. The migration command below is for a fresh, isolated installation. The verification run targeted relay_test and disposable upgrades only.

```sh
pnpm install --frozen-lockfile
pnpm db:up
pnpm db:migrate
pnpm db:check
RELAY_AI_ENABLED=false pnpm dev --hostname 127.0.0.1
```

Use fictional participants only. Follow [Scout](scout.md) to confirm an order, choose a current participating supplier and disclose the necessary scope, destinations and delivery terms. Keep the budget private. The recipient can save an incomplete quotation, preview the terms and submit a nonbinding revision. In the buyer session, open **Review delivered cost** from the response or **Compare delivered quotations** in matching. Check expiry and required facts before expanding the calculation or rechecking matching. Compare all submitted quotations evaluates the authorized selection, capped at 50 in stable inquiry order, then shows three at a time. A partial set is labeled. A single-response view covers just that response.

### Synthetic worked order

At 09:00 Asia/Kolkata on 17 December 2026, consider 150 individually personalized rigid gift boxes to Ahmedabad by 29 December. Only for this example all technical, capacity, delivery, validity and non-itemized inclusions are confirmed. The inclusive ceiling is ₹45,000.

| Quote | Delivered arithmetic | Result |
|---|---|---|
| A | 150 × ₹245 + ₹1,800 setup + 150 × ₹15 names + ₹1,600 freight + ₹3,000 stated tax | ₹45,400. Over by ₹400 |
| B | 150 × ₹290 including every mandatory charge | ₹43,500. Lowest complete eligible price among these offers |
| C | 150 × ₹260 plus unpriced nonnegative freight | At least ₹39,000. No upper bound or exact rank |

For C, ₹6,000 more meets the ceiling, ₹4,500 ties B and ₹4,499.99 is the most that beats B by at least one paise. With a strict ceiling the first limit falls to ₹5,999.99. These are private arithmetic limits, never suggested prices. Several unresolved fees share one allowance. The draft asks only “What is the total freight charge to deliver all 150 boxes to Ahmedabad?” Corrections invalidate the earlier current result. The comparison opens no order and reserves no capacity.

### Calculation and limitations

- Enter amounts as safe whole minor units. Display supports INR, USD, EUR, GBP, JPY and KWD. No currency conversion. Scout requires the disclosed currency and exact requested quantity. A different order needs a revised scope. Unsupported currencies and ambiguous conversions require review.
- This quotation format covers one coherent order line. One line or order fee applies once. Per-piece, whole pack, whole batch and per-destination charges use explicit counts. Bands use inclusive ranges from one with no gaps. All-unit pricing uses one applicable rate. Graduated pricing adds the applicable slices. Expired bands require review. Multiple unrelated products, ambiguous pack sizes or alternative configurations need separate clarification. The engine cannot allocate joint fulfillment.
- Legacy components are separate additions to the order. Keep a field blank when using its structured counterpart. Use explicit included, waived, inapplicable, optional, extra and unresolved treatments. Declare all remaining mandatory costs included only when supported. Free, waived and unknown stay distinct. Duplicate normalized keys and overlapping freight labels require review. Free-form synonyms can still need human reconciliation.
- A supplied integer basis-point rate uses the unadjusted product amount or individual extended rows. Explicit rounding supports half up, down or up. A fractional result without a rule requires review. In Q25, 4,350,150 paise plus 43,501.5 rounded half up gives 4,393,652. Taxes are supplied terms only. Included portions add nothing. An unconditional discount reduces price once. No inferred ordering, compounding, tax credits or regional tax policy. Conditional discounts invalidate a floor. Advances reduce the balance, refundable exposure is separate and contingent rebates and penalties remain outside purchase cost.
- OPEN and RANGE retain only defensible endpoints. A floor over the ceiling proves conflict. A firm maximum within it can prove budget fit. Equality fails a strict limit. Inconsistent totals require review even at one paise. Displayed effective units use half-up rounding and have no effect on comparisons. Private scenarios include only selected available options. Check equivalent names and specifications with suppliers. A price change and rounded percentage are descriptive only, with no percentage at a zero prior price.
- The buyer view checks half-open exact times, inclusive UTC response days and explicitly zoned last valid quotation days (UTC or Asia/Kolkata). Missing day semantics block eligibility. Expiry and required arrival are independent. A quotation cannot prove dispatch or arrival through price alone. One date window and declared delivered basis must cover all disclosed stops. Separate per-stop clocks and splitting an order remain outside this model.
- Scope checks use the confirmed revision, publication, demand, destination, mandatory checks and selection. The buyer view reports the previous submission on the same inquiry revision when authorized, recalculated at review time. Earlier inquiry revisions remain in Scout history. No price comparison across different configurations. Supplier statements are declarations. Only exact, current, consistent prices with all required checks passed qualify. Equal prices tie. Unresolved, stale, expired, incompatible or conditional entries cannot lead.
- Reauthorize on every read, export and action. Refresh on focus and time boundaries. Exports are private, time-stamped, nonbinding snapshots. Reopen to obtain a current decision. Never use a digest as an access grant. A draft requires separate Scout review, approval and delivery. The commercial generator uses templated labels for recognized fees and a general mandatory-cost question for unknown labels.

### Validation

The synthetic data copy lives in tests/fixtures/offer-cases.json. The adapter validates the schema, shallowly replaces base fields for each case and feeds production decisions and comparison. DENY and OMIT map to NO_ACCESS and NOT_VISIBLE only in test assertions. The separate holdout uses ten independently labeled cases. Evaluation and benchmark runs do not populate a real workspace. Install the matching Playwright Chromium, WebKit and Firefox builds for the extended local run.

```sh
RELAY_AI_ENABLED=false RELAY_WEBKIT=1 node scripts/checkpoint.mjs pnpm install --frozen-lockfile :: \
  pnpm db:up :: \
  pnpm db:check :: \
  env RELAY_TARGET=test pnpm db:migrate :: \
  env RELAY_TARGET=test pnpm db:check :: \
  node --test scripts/checkpoint.test.mjs :: \
  pnpm lint :: \
  pnpm typecheck :: \
  pnpm test :: \
  pnpm test:integration :: \
  pnpm intelligence:eval :: \
  pnpm matching:eval :: \
  pnpm scout:eval :: \
  pnpm offers:eval :: \
  pnpm test:security :: \
  pnpm build :: \
  env RELAY_FIREFOX=1 pnpm test:e2e
pnpm offers:bench
```

## Local performance

Warm measurements on macOS x64, Intel Core i5-8279U at 2.40 GHz, eight logical CPUs, 8 GiB RAM, Node 22.18.0 and native PostgreSQL 14.23. Each path had three warmups and 20 measured samples, a single client and no cold-cache flush. Values are median / nearest-rank p95 in milliseconds. Counts in parentheses are the maximum SQL calls inside the measured service. The workspace transaction, network and rendering are outside these timings.

| Responses | Calculate batch (0) | Hydrate 3 (1) | Compare 3 (5) | Compare brief (5) | Inbox broad (1) | Inbox selective (1) |
|---|---|---|---|---|---|---|
| 100 | 1.255 / 1.714 | 14.530 / 15.549 | 25.414 / 28.136 | 27.341 / 29.383 | 5.014 / 5.555 | 3.870 / 4.021 |
| 1000 | 5.680 / 6.830 | 16.079 / 18.975 | 28.309 / 30.926 | 29.865 / 30.532 | 4.482 / 5.207 | 12.726 / 14.771 |
| 10000 | 56.033 / 62.564 | 16.204 / 17.868 | 28.023 / 31.082 | 29.645 / 32.300 | 4.438 / 4.906 | 98.430 / 108.735 |

The isolated transaction creates four published suppliers and three complete submission records through Scout. These carry A, B and C pricing shapes, with technical questions still open. Additional synthetic threads on other briefs use minimal inquiry metadata and a repeated price payload. The batch cycles the three shapes. Both comparison reads hydrate three actual submitted offers inside the larger workspace. This does not simulate 10,000 eligible offers for a single brief, 10,000 concurrent clients or real user traffic.

Before narrowing the locked publication join, the 10,000-row three-offer median / p95 was 117.008 / 143.731 ms. The corresponding hydration was 95.397 / 111.060 ms. The lateral join keeps the current supplier, settings and passport checks together, with one query for the rows. EXPLAIN ANALYZE showed indexed inquiry and response lookups with nested loops and row locks. Very small temporary tables also used sequential scans. More than 50 candidate rows can need additional batches to exclude hidden suppliers before calculating coverage. Inbox returns at most ten items with an eleventh for continuation. Broad reads stopped early at the larger sizes. A selective substring search by one thread ID visited all 10,000 inquiry rows. Search indexing, larger participant sets and concurrency need separate study. See the local validation ledger for both sets of plans.

## Integrated validation

The integrated check at d9837e0 passed in 1103.63 seconds with no reported skips. Frozen installation, database checks, test migration, the exit-37 sentinel and empty or missing command test, lint, strict TypeScript and production build passed. Native PostgreSQL 14.23 ran 11 migrations twice on an empty disposable database with 40 public application tables. Upgrades started at migration counts 3, 5, 8, 9 and 10. A Phase 07 quotation retained null shipping, an invalid revision failed its foreign key and a duplicate recheck failed uniqueness. Rollback left zero test events. The development database was checked only. No reset or owner migration.

The main suites passed 234 unit, 99 PostgreSQL and 39 Playwright tests, totaling 372. The browser count includes 14 desktop Chromium, 14 mobile Chromium emulation, ten WebKit and one Firefox restart journey. Each restart journey uses three production server processes with synthetic accounts. The 117 unit and 62 PostgreSQL security checks overlap the main suites. The two validator tests and separate evaluations are excluded from 372. Hosted CI was updated locally only.

### Evaluation results

| Layer | Measured result | Scope and exclusions |
|---|---|---|
| Earlier intelligence | 26/26 development and 12/12 holdout checks | Mocked or local only |
| Earlier matching | 31/31 development, 5/5 holdout decisions and 45/45 mandatory references covered | 31 nonpass decisions. Seven access checks. Zero external calls |
| Earlier Scout | 28/28 open references covered, 28 questions generated and mapped | 18 delivered internally, two answered and resolved. Nine blocked operations, two accepted internal deliveries, two receipts. Zero external requests |
| Supplied isolated quotations | 52/52 states, reasons, budget and eligibility | 26 exact, five open, five ranges, five reviews, two mismatched, two stale, four inactive, one omitted, two denied |
| Exact totals and bounds | 26/26 exact, 10/10 bounds | 16 cases had amounts withheld. State and absence of amounts were checked. No additional abstentions |
| Budget | 23 pass, seven fail, six unknown, 16 unevaluated | Zero incorrect promotions among six budget unknowns |
| Eligibility | 15/15 eligible, 0/37 false positives | Includes 3/3 withheld without data. No skipped decisions |
| Order and ties | 8/8 groups, 2/2 groups containing ties | Includes no eligible candidate, permutation, one-paise gap, stale and hidden entries |
| Separate holdout | 10/10 eligibility decisions, 0/8 false positives, 6/6 exact totals and 3/3 bounds | Two open, one range and one withheld conflicting total. Two eligible. One independent ordering checked, no tie labels |
| Holdout issues | Precision 7/7, recall 7/7, safe questions 7/7 | Unique issue codes per case. Three negative controls. No issue or wording labels inferred from the supplied cases. Zero network requests |

The original test JSON remains unchanged. These small synthetic corpora measure the stated rules, without estimating field accuracy. Unknown and withheld states are deliberate decisions. The offer evaluation asserts the absence of a wrong positive on each labeled case. It does not estimate population frequencies.

The PostgreSQL suite tests two buyer identities, separate suppliers, an actor switching between roles, loss of membership and session, denial of foreign reads and exports, opt-out, removal of publication, withdrawal during export, correction, duplicate recheck, exact draft wording, notice isolation, hidden counts and preserved requirements. The controlled three-supplier integration fixture uses the existing **strict** under-₹45,000 brief. Its freight limit is ₹5,999.99. Correcting C to ₹4,499.99 freight produces ₹43,499.99. Removing C restores B at ₹43,500. This separate test exercises persisted responses with confirmed quantity, region and capacity. The supplied example below uses an **inclusive** ceiling. The browser path checks a partial order and unresolved facts, not the assumption that every technical condition passes. No leakage, unapproved dispatch, live supplier communication, purchase or automatic acceptance was observed within these tests.

Local synthetic validation does not establish hosted CI, Docker or PostgreSQL 17 runtime behavior, production-scale availability, physical mobile behavior, Safari or assistive technology support. Production authentication, verified email ownership, recovery, backup and restore drills, retention and deletion policy, secret rotation, distributed rate limits, private evidence storage, malware screening, abuse response, moderation, provider governance and independent security and load reviews remain outstanding. Authorization is application-enforced. PostgreSQL RLS remains off. Regional tax, currency, rounding and fulfillment policy need qualified review. External processing, sending, orders, reservations and payment are outside this work.

A later separately authorized phase may use scoped versioned references, exact requirement constraints, expiry, charge bases and applicability. It must reauthorize the user, workspace, membership, recipient access, latest active reply, publication, preferences, requirement revision, validity, capacity and destination at use time. Recompute prices. Setup, batch fees, tiers, thresholds, tax, freight, rebates and shared capacity are potentially nonadditive. Preserve uncertainty. No offers were combined.

## Private review

Use **Explore negotiation** on a current whole-order quotation for [negotiation analysis](negotiation.md). Proposed terms live in a separate review. They never replace the quotation or its original calculation.
