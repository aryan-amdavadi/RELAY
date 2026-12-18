# Scout · private marketplace inquiries

## Baseline and plan

Verified main at 67ae169. The original untracked Phase 6/ is outside all staging lists. The configured GitHub origin has no local upstream tracking branch. Native PostgreSQL, the existing App Router, Better Auth session, Drizzle migrations, Zod contracts, Vitest and Playwright remain in use.

1. Address the six omitted question references and profile Phase 06 seed retrieval. Keep the existing corpus, cap, eligibility joins, stable order, sparse fallback and deterministic comparisons.
2. Add revision-bound inquiry, approval, ledger, response, timeline, consent and notification persistence. Use the existing locked workspace transaction and explicit participant checks. Keep the protected evidence vault separate.
3. Build pure planning, disclosure, response reconciliation and lifecycle rules in src/domain/scout. Resolve live approved claims, buyer authority, immutable revisions and transactional internal delivery in src/server/scout. Use a single same-origin API and the existing workspace shell.
4. Connect buyer planning, supplier response editing, conversations, follow-ups, reevaluation, comparison and export. Keep supplier consent off initially. Use individual recipient approval only. A successful internal delivery is a committed inbox record. No external service, attachment sharing, AI or asynchronous worker is required.
5. Exercise synthetic tenants, concurrent retries, browser restart, privacy, evaluation and performance. Retain the fail-closed checkpoint runner, original evaluations and full regression gate. Stop before offer ranking or binding actions.
## Implemented workflow

The authenticated App Router page at `/inquiries` uses the existing workspace shell. The private server page loads lists and detail, and the client posts explicit commands to `/api/scout`. `src/domain/scout` owns deterministic rules. `src/server/scout` owns database access and delivery. Guests stay in memory. The original fictional comparison cannot send an inquiry.

### Start a campaign

1. In a synthetic supplier organization, publish an approved local passport. Open **Inquiries → Communication preferences** and enable internal inquiries. Only a manager can change participation. An empty restriction list accepts all categories or regions. Nonempty lists require exact case-insensitive matches. Size bounds require a matching unit. Pauses include the selected UTC day.
2. As the buyer, confirm the requirement and choose **Find suppliers → Plan with Scout**. Name the campaign and choose a purpose. Commercial, delivery, availability, quotation and capability requests start from current results. A known conflict excludes an ordinary RFQ. Explicit capability clarification requires a remaining uncertainty. Follow-ups start only from a submitted reply.
3. Inspect the coverage matrix and the exact recipient view. Select fields deliberately. Save edits, approve that revision and then choose **Send internal inquiry**. Repeat for each selected supplier. No group send or automatic enrollment exists.
4. Switch to the recipient manager account. Search the supplier inbox, open the shared view, accept for review, request clarification or decline. Save partial answers, resume, preview and submit. Correct by submitting a new revision. Withdrawal removes the active declaration from reevaluation.
5. As the buyer, check notifications and campaign activity. Compare two or three active responses to the same requirement revision. Inspect prior statements, conditions, charges and unresolved questions. Review before reevaluating. Draft, approve and send a follow-up separately or close the thread. Each participant can export their permitted history.

### Planning, coverage and RFQs

The target consists of the requirement identity, confirmed number and version, matching run, cap, state and opaque supplier reference. The server resolves the approved publication again under the current account. It requires a complete, current candidate and validates the exact run, consent and scope. The current implementation reruns the bounded matching pool. A changed result set can invalidate the entire state. Refresh stale matches before planning. The unique recipient key prevents silently rerouting an old thread.

The Phase 06 generator groups only identical scoped questions. Scout retains references to each mandatory check, reason, evidence, priority, answer kind, rule source and supplier. It separates delivery from production and keeps region dependencies. Quantity covers order limits and multiples. The price question requests a breakdown. The matrix preserves supported and incompatible terms, covered gaps, buyer clarifications, unsupported terms and cap deferrals. The count of covered references can exceed the number of prompts. Disclosure and answer validation are separate. An answer about an undisclosed destination cannot confirm service to that destination.

The RFQ builder keeps the confirmed product, quantity, unit, pack and currency. Specifications distinguish mandatory terms and preferences. Only controlled wording choices can modify prompts. Changes to buyer constraints require a new confirmed requirement. The recipient sees the reference, purpose, revision, selected fields, questions, requested breakdown, response deadline if set, internal channel and nonbinding notice. Budget, destinations, arrival and specifications default off. Prompts are rebuilt from safe templates to avoid interpolating withheld values. No contact, raw brief, internal matrix, competitors, evidence bytes or attachments are copied. Review any product descriptions, shared specifications and manually entered text for private information.

### Inquiry DNA, approval and delivery

Schema 1 stores the plan, exact visible projection, response pointer and supplier preference. The plan binds tenant, confirmed revision, matching target, recipient, publication, revision, questions, settings, response schema, channel, empty attachment list, zero cost, timestamp and approval identity. Canonically sorted SHA-256 covers the whole snapshot and separately the projection. Both are private integrity identifiers. Approval binds actor, recipient, channel and both digests. Editing before delivery creates another revision, returns it to draft and requires fresh approval. The same buyer must send. The server rejects unsupported fields, expired deadlines and stale references.

| Action | Effect |
|---|---|
| Create or revise | Private draft. Undelivered drafts can be cancelled. |
| Approve | Immutable approval for one exact revision. No inbox change. |
| Send | A committed receipt makes that revision visible as dispatched. Opening marks read separately. |
| Review or clarify | Under review, or awaiting buyer clarification until an explicit reply. |
| Submit | Partial or received according to answer states. Completeness alone does not establish feasibility. |
| Follow up | New private draft and approval on the existing thread. The supplier sees only delivered content. |
| End | Cancel before delivery, decline or close after delivery. Deadlines derive expiry at read time. |

Campaign identity is workspace, requirement, confirmed number and campaign name. The activity view is anchored to a permitted inquiry and pages across the matching group. There is one thread per recipient per confirmed revision even across campaign names. Source-controlled initial limits are five recipients per campaign, twenty workspace and thirty supplier deliveries per day, three follow-ups per thread, 24 questions, ten clarification messages per side and 1,200 characters per message. These are product policies. Dispatch serializes under the buyer workspace and recipient transaction lock. Recipient blocking also affects future planning. The suggested follow-up interval is configurable from one to ninety days.

The provider interface accepts only internal and synthetic channels. The real application route uses only INTERNAL_MARKETPLACE. The approval check, unique receipt, inbox pointer, event, audit and notice all share a transaction. One committed attempt per revision is enforced by the ledger and approval foreign key. Authorized retries return the receipt. Failure rolls back without an ambiguous external side effect. There is no worker, external outbox, live notification transport, automatic retry or scheduled message. A future external transport would require its own consent, outbox, recovery and reconciliation design.

### Response Studio and evidence

The private draft is visible to the supplier organization’s managers. Submission validates typed question IDs and values, the current revision, response request token and role. A repeated token with identical submitted content from the same actor returns the same revision. Other writers must reload after a version conflict. Answers can be confirmed, conditional, unsupported, unknown, declined or inapplicable. Values use yes/no, numeric, date, date range or bounded text formats. An unanswered question stays open. Conditions and explicit exclusions are retained.

A preliminary quotation covers one order line. Unit price, base, setup, customization, packaging, tax, shipping, other mandatory charges, optional extras and stated total use integer minor units. Unknown charges remain null. Optional extras are outside the mandatory sum. The validator checks safe arithmetic, unit extension, inclusion flags, terms, exclusions, timing and validity. It preserves the entered amount even when arithmetic disagrees. There is no binding acceptance or currency conversion.

Supplier, author, inquiry, delivery revision, response ID and number, timestamps, conditions, validity, original answer and evidence label are tied through the stored record. Normalization is deterministic. The reevaluation event captures original and normalized claims, response references, changes and remaining constraints. A reference to a published option is a declaration. It cannot confer independent verification. Contradiction rules flag changed claims or totals, explicit conflicting checks, inconsistent charges, limitations, quantity versus capacity and timing conflicts. Review prompts are rule-generated. Free text is never executed.

Reevaluation validates live authority, requirement, publication, response and scope again. Only supported mappings on unknown checks can affect the decision. Capacity, arrival and price use the Phase 06 comparators. Quantity confirmation can address an unknown multiple. Other unsupported mappings stay open. Failure outranks unknown and unknown prevents compatibility. The new buyer-only event leaves both the original matching run and the public passport unchanged. The latest submission per delivered revision is considered within this thread. A later question takes precedence, including an unknown answer, and expiry or withdrawal blocks reuse. Follow-ups omit resolved questions and flag conditions, uncertainty, changed evidence or expiring prices. There is no global conversation memory.

Lists and notices page by ten and activity by twenty. Notifications are unique per event, membership and workspace. The server filters deep links and unread counts again against current access. Buyer-only events stay out of supplier views. Conversation messages are plain text with a stored participant side and revision. Export includes submitted history, even withdrawn statements, and excludes the other party’s private data. See [privacy](privacy-and-security.md) for cascading deletion and retention tradeoffs.

## Delivered quotation review

In Response Studio select Include quotation and Specify pricing basis and inclusions. Enter minor units, state the coverage of delivery and confirm other inclusions only when known. Inspect the preview before submitting a revision. Correct a submission by submitting a new revision. Buyers can use Review delivered cost or Compare delivered quotations from matching. A commercial clarification produces an unsent recipient preview. Existing approval, delivery and follow-up limits still apply. [Examples and assumptions](offer-intelligence.md).

## Scoped planning inquiries

The planner prepares unsent task drafts for separate review. They are distinct from whole-order Scout inquiries. An immutable task projection limits disclosure to one allocation with its process, location, quantity and required interface. Response declarations can specify capacity, working days, custody, acceptance, price and timing. A buyer evaluates them through the [coalition workspace](coalition.md). They cannot supply whole-order prices or bypass the existing explicit delivery controls.

## Alternative clarification

The [Finder](alternatives.md) can prepare explicit, task-specific drafts with capacity, lead time, material, process, certification, transfer and charge questions. Matching, current publication and recipient scope still apply. Disclosure review and any later delivery approval remain separate.
