# Negotiation Intelligence

## Purpose and limits

Negotiation Intelligence helps a buyer compare a current submitted quotation, private commercial objectives and a bounded set of proposed changes. It is deterministic and advisory. A calculated proposal is neither supplier acceptance nor a prediction of acceptance.

The feature does not send inquiry messages, counteroffers or follow-ups. It does not mark offers accepted, change an original quotation, execute a purchase, reserve capacity or make a payment. There is no autonomous discovery or negotiation.

Open **Explore negotiation** from an authorized current quotation. The workspace displays source terms, uncertainty, feasible proposals, fallbacks, a no-deal position and private revisions. Every changed input needs an explicit comparison. Cancellation discards partial candidates. A stale quotation or review must be reopened.

## Architecture and source contracts

The browser calls the same-origin, no-store negotiation endpoint. The server validates current tenant membership and buyer authority, and projects currently authorized delivered quotations. The strictly parsed `negotiation-1` contract pins the brief, inquiry, response number and revision, with optional reviewed fulfillment plan, simulation and saved alternative revisions. Each read and write re-resolves the source and rechecks its digest. Private revisions are bound to the current source stamp, actor, session and prior revision.

Domain modules receive normalized offers, typed private policy and history. They have no React, provider or network dependency. Hashing, cancellation, time and storage are passed at boundaries. The engine calculates candidates locally and sorts deterministically. It cannot change the source quotation. Input, result and revision schemas reject extra fields and oversized work.

The current pool includes only offers authorized to the buyer and delivered to the relevant inquiry. It is capped at 50 visible offers. Other buyers' offers cannot become a benchmark or fallback. Reopen the page after a source, membership or review version changes.

## Commercial terms and money

Source quotes are normalized through the existing pricing engine. INR is stored as integer paise. The display layer formats rupees. Exact integer pricing and the existing half-up rounding rules are used. Tier boundaries, quote quantity, package basis, taxes, known fees, delivery terms and validity are preserved.

Known amounts retain their source calculation trace. Missing or ambiguous freight, taxes, deposits, timing, inspection, warranty, availability and delivery scope remain unknown. They never default to zero. Unsupported currency conversion is infeasible. A contradictory total is flagged. Invalid, expired, withdrawn, inaccessible or superseded quotations cannot support a proposal.

The total exposure and cash due before delivery use only assessed quotation evidence. A per-unit value is shown only when a whole-order total is known. A present-value estimate requires both an explicit buyer-supplied balance-payment interval and financing rate. No market price, tax rate, exchange rate, fee or financing assumption is invented.

## Objectives and reservation limits

All change permissions default to none. Buyers explicitly allow issues such as unit price, quantity, deposit, payment days, delivery shift, freight, tooling, packaging, inspection or warranty. Private maximum cost, minimum quantity, maximum advance, timing, deadline, approval flags, permitted concession count and search limits are evaluated before ranking. Strict budgets use integer boundaries. A score cannot override a failed boundary.

An optional supplier floor entered in the workspace is labelled hypothetical. Supplier reservation prices are not available from an asking price. Without a verified supplier floor the agreement zone is unknown. The engine reports conditional or hypothetical overlap only when those bounds were explicitly supplied. No acceptance likelihood is calculated.

## Proposal search, cost and ranking

The deterministic search varies only explicitly permitted buyer changes. Canonical issue combinations form bounded candidate identities. Work is limited by the configured candidate budget (at most 128 retained and four times that many considered), term depth (at most six), rank limit (24), simulation budget (128 replays) and an eight-second alternatives or twelve-second negotiation service deadline. Search status distinguishes exhaustive evaluation from bounded, exhausted or cancelled work.

The feasibility check reprices a proposal against the original quotation and tests hard cost, deposit, quantity, validity, delivery, evidence and technical requirements. Changed quantities need capacity confirmation. An absent capacity limit remains unknown. A proposal needing approval is not treated as approved. Missing mandatory evidence blocks feasibility.

Feasible proposals are ranked across cost, cash, payment timing, delivery, diagnostic risk, concession burden and number of changes. Each dimension is lower-is-better. Values are normalized across the current feasible set and multiplied by the buyer's explicit weights. Incomplete dimensions are omitted for every candidate. This is a relative comparison, not a calibrated utility or outcome probability. Pareto dominance is shown separately, with stable key ordering for ties. Equivalent simultaneous options are offered only when distinct frontier proposals show positive measured preference within the buyer's point tolerance.

The ranked row includes changes, estimated costs, hard failures, uncertainty, requested approvals, reciprocal concession terms, and evidence needed for confirmation. A multi-issue change does not imply that its parts will be accepted together.

## Fallback and leverage

The current authorized quotation is the retain choice. Comparable current offers can enter the fallback pool only within the same product and scoped commercial group. A fallback with unknown availability, cost, validity, switching cost or mismatch is not called a winner. The buyer can defer without agreement.

A pinned, current reviewed fulfillment plan is replayed for baseline and one synthetic diagnostic. Its report and any saved Alternative Finder run are checked against the current plan and simulation stamp. A saved alternative can show its stress results, evidence gaps and changes. Plans remain advisory and do not reserve capacity or switch suppliers. The feature makes no autonomous planner change. Recheck the plan with the planner before acting.

Leverage is descriptive. It may reflect an eligible scoped alternative, an evidenced quantity tier or buyer-authorized timing flexibility. Its source and limits are displayed. No supplier preferences, emotions, urgency, minimum prices or acceptance behavior are inferred.

## Fulfillment simulation

Commercial-only changes do not trigger simulation. When a proposal changes operationally relevant terms, the service replays the current quoted whole-order arrival window using the Phase 10 event engine and a separate one-day diagnostic. It reports before, after and shock outcomes, quantity, arrival and uncertainty. Internal resources, route dependencies, actual production capacity, supplier commitment and execution remain unknown unless another authorized pinned artifact supplies them. The review does not extrapolate a price change into improved operations.

## Response and trajectory records

A buyer can record a structured report of a supplier response, including changed, accepted, rejected, conditional, clarification, withdrawal or expiry state and selected terms. The record is explicitly a buyer-entered, unverified representation. It does not authenticate a supplier or establish legal assent. Conflicting, incomplete, expired or boundary-breaking records require clarification or cause a stop. Evidence remains attached to the original submitted quotation.

If the authorized delivered response contains a current numeric capacity confirmation, and the scoped matching check passes, a proposal to change quantity is checked against that limit. Otherwise revised capacity must be confirmed. A response marked rejection, withdrawal or expiry blocks previous proposals from further handoff. The trajectory shows recorded movement, distance to the requested price, repeated proposals, concessions spent, remaining capacity and unresolved terms. There are no hidden-intent or supplier-emotion predictions.

Recommendations can say continue review, consider a fallback, clarify, request approval, hold, walk away from reported terms or defer. They never reject or withdraw an offer or schedule another communication.

## Private records, drafts and handoff

Migration 0014 adds `negotiation_run`, keyed by organization, actor and session. It enforces revision and request uniqueness and references the scoped confirmation and inquiry response. Each record includes a validated parent, pinned source, input policy and result digest. A repeated request is idempotent. Concurrent stale writes fail. Reads, exports and history require the same current buyer authority and exact source stamp. One actor may open the 20 most recently used sessions for a source. A session has at most 100 revisions.

A private JSON export or printable summary contains confidential buyer strategy. It is labeled for internal use and should not be forwarded. Browser print behavior was tested with a stubbed print function; the native operating-system dialog was not tested.

The supplier-facing draft is generated from a strict static allowlist using only selected proposal terms and generic clarification questions. It excludes private budgets, reservation prices, weights, concession limits, alternative offer contents, internal evidence IDs and scores. Buyers preview it before saving the exact digest as a private, explicitly unsent revision. No communications provider is available.

Handoff requires a fresh source, selected eligible proposal, current revision and explicit buyer action. It produces a private non-binding advisory record for later review. It cannot create a commercial execution state. The existing planner does not have a separate negotiated-draft lifecycle, so planner changes must be reviewed independently.

## Migration, validation and benchmarks

Apply migration 0014 only to an explicitly intended database after review and backup. The owner development database was not migrated. Automated tests use only `RELAY_TARGET=test`, synthetic local accounts and disposable database copies. External AI and communications are disabled. The Phase 12 CI job runs `pnpm negotiation:eval` alongside earlier gates.

Useful commands, each run separately under the repository Git checkpoint protocol:

- `pnpm test`
- `pnpm test:integration`
- `pnpm test:security`
- `pnpm negotiation:eval`
- `pnpm test:e2e`
- `pnpm negotiation:bench`

The version 1 synthetic acceptance evaluator independently specifies 80 scenario families and checks 135 fields. Its database portion uses scoped local accounts and intercepts external fetch. Security test subsets overlap the regression suite. The E2E tests use synthetic local supplier inquiry and quotation fixtures; they exercise review, cancellation, persistence, private export, untrusted response, and unsent handoff.

The reproducible benchmark uses two warmups and 20 measured calls, reports the median middle pair and nearest-rank p95, and records heap delta as a rough before-and-after indicator rather than peak memory. On this macOS x64 / Intel Core i5-8279U, Node 22.18.0 and PostgreSQL 14.23 environment, normalization at 10, 100 and 1,000 offers had median/p95 times of 1.16/1.60, 7.26/9.30 and 39.23/40.78 ms at 10, 100 and 1,000 offers. The 32-candidate mixed negotiation median was 100.9 ms, with 69 simulation runs and 12 retained rows. Single-issue negotiation was 0.28 ms. Ten history entries took 1.53 ms. A 20-concession exhaustion workload took 169.2/186.2 ms, evaluated 51 candidates before its 128 replay budget was exhausted, and retained 12. The authorized workspace round trip took 32.4/35.5 ms. Measurement results vary with host load.

The existing substring inquiry search was measured twice at 10,000 synthetic rows. Medians were 40.48 and 40.64 ms, with p95 46.19 and 41.72 ms. Both query plans visited all 10,000 inquiry rows to return one result. Phase 10 measured 41.02 ms median and 49.59 ms p95. These repeated runs did not reproduce the earlier 48.38 ms median, although the full-row scan remains. Exact lookup took about 1.6 ms. Search was not broadened or weakened to improve benchmark results.

## Remaining limitations

- Hosted CI was configured but not run. This completion represents local validation only.
- No physical device accessibility audit was performed.
- The native print dialog was not exercised.
- No production calibration or supplier outcome dataset is available.
- Search work is bounded, and rankings describe the currently projected offers and evaluated proposal set. They do not guarantee a global optimum or complete supply discovery.
- Supplier availability, commitment, negotiation limits, willingness and acceptance remain uncertain unless independently confirmed through authorized evidence.
- Some commercial fields such as payment schedule, inspection and warranty remain unknown when the source quotation omits them.
- Simulation at the negotiation boundary models a quoted whole-order delivery window. It cannot establish unobserved internal manufacturing or logistics dependencies.
- The existing planner lacks a separate negotiated-draft lifecycle.
- No unresolved Phase 12 test failure is known after the completed local gate.

## Extension points

A future authorized phase may propose a dedicated planner-draft lifecycle, verified response provenance, broader scoped operational inputs and more representative performance datasets. Such work needs its own authorization.
