# Scout acceptance and evaluation

Run `pnpm scout:eval` against the migrated test database. The script rejects other targets, shadows the relevant tables, rolls back and blocks fetch. The network never creates a user in the development database. The scenario uses 150 rigid gift boxes with individual printing, Ahmedabad delivery in twelve days and a ₹45,000 ceiling.

## Scope of the lab

Four isolated domain cases introduce one change each to a complete synthetic declaration. A lacks price, B lacks arrival, C lacks personalization, and D has a hard quantity conflict. They exercise targeting independently of the publication schema. The separate PostgreSQL network uses four synthetic opted-in suppliers and the fields available in actual published projections. Public snapshots omit order-specific terms, so these scenarios have additional gaps. D cannot receive an ordinary RFQ. Three drafts are created, C is cancelled, A and B receive one inquiry each and both answer only capacity. Two follow-up revisions are drafted without approval or delivery.

| Observation | Denominator and interpretation |
|---|---|
| 28/28 covered | Mandatory unknown constraint references across three accepted initial plans. |
| 28/28 mapped | Each generated question maps to mandatory unknown checks. No duplicate IDs within any plan, or 0/28 redundant by this test. |
| 18/28 delivered | Questions in A and B’s committed projections. A draft contributes no delivery. |
| 2/18 answered | Explicit capacity declarations only. The other questions remain open. |
| 2/2 resolved | Two usable capacity values. One passes and one fails the required quantity. Only one satisfies this check. Neither response proves full commercial feasibility. |
| 2/2 reevaluations | A remains uncertain at 200 units. B conflicts at 100. Two foreign reevaluations and two out-of-scope submissions are separately rejected. |
| 2/2 projections | Neither includes the withheld city or budget. Test the entire serialized recipient view. |
| 9/9 blocked | One incompatible plan plus eight dispatch attempts covering three unapproved drafts, one cancellation, two foreign principals and two unapproved follow-ups. |
| 2/2 retries | Each returns its first receipt. Four authorized calls produce two unique deliveries and zero duplicate ledger rows. |
| 0 external requests | Fetch is replaced with a counting refusal. No live channel or AI adapter participates. |

The distinct tests below share scenarios. Counts describe checks or sample sizes within one run and are not summed across retries or benchmarks. The restart test creates two threads and three receipts per browser project. The concurrency test uses 21 distinct approvals, with two racing for the last of 20 workspace slots. Separate tests also cover simulated transport, rollback before commit, three concurrent identical calls, repeated follow-up dispatch, stale approval, revoked access and supplier opt-out. No live delivery, response rates, commercial success or external-provider reliability can be inferred.

## Acceptance cross-reference

The 45 case identifiers below are requirements covered across overlapping tests. They are not 45 independent browser tests. U denotes src/domain/scout/scout.test.ts, P tests/integration/scout.test.ts, L scripts/scout-eval.ts, B tests/e2e/restart.spec.ts and its scout-journey helper.

| Cases | Evidence and assertions |
|---|---|
| 01–06 | P rejects a draft requirement, foreign principal, stale result, withdrawn publication, suspended profile and disabled consent. |
| 07–10 | U and L check known facts, scoped deduplication, pricing, individual printing and separate production and arrival. |
| 11–13 | U, P, L and B inspect the recipient projection and private drafts. The supplier can read only their own sent revision. Competing quotations stay outside the projection. |
| 14–17 | P tests unapproved dispatch, changed content, digest and recipient substitution, and loss of membership after approval. |
| 18–20 | P rolls back delivery, races three requests, denies a different supplier and restores a supplier-only draft. B exercises reload. |
| 21–23 | U and P retain unknown and conditional states and prevent promotion to independent evidence. |
| 24–26 | U removes tax and shipping separately and checks totals. P preserves missing shipping and mismatched revisions. |
| 27–31 | U flags incompatible public claims, changed amounts and timing. L checks partial responses and the existing decision engine. U checks complete price resolution and immutable buyer limits. Reply writes target inquiry tables only. |
| 32–35 | P rejects withdrawn evidence, requires another approval and replays one follow-up receipt. U checks expiration. Later answers cannot silently erase an earlier scoped declaration. |
| 36–39 | P and L test cancellation and membership-bound notifications. B checks restart and receipt count. U checks the five-recipient boundary. P tests duplicate campaign entries and a quota race. |
| 40–44 | L and P use blocked fetch, disallowed channel and attachment fields, hostile markup treated as text and wrong question and participant IDs. The existing vault integration tests reject cross-owner downloads. Scout has no attachment endpoint. |
| 45 | Original unit, database, security, browser and evaluation suites run in the final gate. |

In these synthetic checks there were no observed unauthorized deliveries, cross-tenant leaks, duplicate logical deliveries, automatic buyer edits or fabricated independent verification. These negative observations apply to the tested paths. No comprehensive security certification or live supplier validation was performed.
