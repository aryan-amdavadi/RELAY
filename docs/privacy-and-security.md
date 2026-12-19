# Privacy and security

Use synthetic data. Guest descriptions and revisions stay in memory unless the buyer explicitly imports text. Authenticated descriptions autosave to the selected local PostgreSQL workspace. Users should choose visibility before typing. No external model, mail, supplier, tracking or payment service is connected.

Same-origin JSON mutations require a matching host and allowed origin. Browser tokens are handled by Better Auth cookies. Authentication logs are disabled. Public errors omit database exceptions. Audit rows carry identifiers, event type and time, without descriptions, tokens or passwords. The ordinary activity feed checks resource visibility again. Revoked sessions fail database checks. Activity is not a complete authentication audit log.

Settings export downloads the current profile, preferences and authored records and revisions in the active workspace. Protect the downloaded JSON. Draft and account deletion require a password. Account deletion also requires typing DELETE. It removes the user, sessions, account, memberships, associated invitations and private requirements. A shared organization owner must transfer ownership first. Shared content may still contain identifying information supplied by the buyer. No automatic anonymization of free text or backups is provided.

This is local infrastructure. Before public use, add least-privilege database roles, backup and retention controls, proper secret rotation, request size limits, distributed abuse protection, verified email, recovery, TLS and an independent privacy and security review. Local operator verification and the isolated CI service are inappropriate for production. Already-rendered content in another tab can stay visible until reload. Server-side checks prevent stale tabs from authorizing new writes.

## Supplier safeguards and prerequisites

Suppliers choose their audience. Authenticated local sharing is possible only through explicit fields and publication actions described in [the passport guide](capability-passport.md). Manager-only activity uses a supplier resource identifier so it stays outside ordinary requirement feeds. Exports, printed records and already rendered pages can remain after withdrawal. Avoid sensitive information in free text or search terms. Supplier records remain with their organization when a former member deletes an account.

Before a pilot, add production private object storage, malware scanning, tested evidence retention and deletion, supplier consent and publication policies, independent review standards, staffed dispute and moderation processes, reviewer grant lifecycle controls and incident response. Resolve all earlier blockers including live account verification and recovery, production secrets, distributed rate limits, backups, restoration drills, independent security review and physical-device accessibility testing. Verify Docker runtime and hosted CI separately. No production readiness or regulatory certification is implied.
## Intelligence processing

See [processing boundaries](intelligence-gateway.md) and [configuration](ai-provider-setup.md). Source and suggestions stay out of the ledger and ordinary logs. Usage reporting contains task metadata, estimates and token counts. Personal exports include the actor's own workspace usage. Revocation blocks future requests. It cannot retract a transmission. Expired cache entries are inaccessible and cleared on lookup or eviction. Process memory, metadata retention, deletion procedures and provider contracts require further review.

Outstanding launch work includes live provider and pricing validation, account-specific data processing review, production credential management, distributed throttling, billing reconciliation, authorized real-world evaluation, injection red-team testing, semantic index operations, retention and deletion. Existing operational, evidence and supplier blockers remain open.
## Scout records

A signed-in buyer with brief visibility or a recipient manager can export their own view of one inquiry. Suppliers receive only delivered projections. Both participants see submitted response history including withdrawn revisions. Keep downloaded copies private. Draft responses are supplier-only. The shared conversation follows the confirmed brief and the recipient passport. Deleting either parent cascades the entire shared thread, including the other side's access, approvals, responses, notices and delivery history. Export authorized records before deletion. Ordinary membership loss removes access and personal notices without erasing the thread. Existing private account erasure can remove private requirements. This local policy requires review of both participants' retention needs, preservation, anonymization and backup erasure before production. Audit entries contain event types and references only.
### Scout disclosure

Only the server-generated recipient projection can be delivered. Budget, destination, arrival and specifications require affirmative sharing. Free text can still contain sensitive data, so review shared fields, clarifications and replies before sending. Attachments are unsupported. The authorization rules in the evidence vault remain independent. Digests, resource references and audit metadata are private. Delivery and notification data remain local. See [synthetic checks](scout-evaluation.md).

## Offer privacy

Only an authorized buyer can view cost reasoning or export a comparison. The seller sees its own submissions and recipient-approved terms. Optional selections stay in the buyer request. Numeric thresholds, other suppliers and private questions stay out of the Scout disclosure. The clarification builder uses safe templates and previously disclosed fields. Creating a draft cannot dispatch it. Export and print actions request a new report with private no-store responses. Protect downloaded files and printed copies locally. Revoking access can prevent future requests, but cannot recall existing copies. The application uses transaction checks and row locks. Conflicting writes can require a retry. See [offer limits](offer-intelligence.md).

## Coalition access

All plans belong to the buyer workspace and inherit confirmed-brief access. A participant sees only an individually approved, internally delivered task projection. The scoped response is read under a lock with the matching delivery, publication and confirmation. No shared cache or external provider is involved. Revocation invalidates access at the next server check. Downloaded files and already displayed material cannot be recalled. See [the authorization and retention limits](coalition.md).

## Private fulfillment analysis

Keep scenario names and changes tenant-private. No guest import, shared trace cache or supplier-by-supplier disclosure of budget, headroom, alternatives or stress data. The POST is same-origin and no-store. Downloads require fresh authorization and create a local copy beyond subsequent revocation. Refresh or close stale tabs. The fictional lab uses local controls only. See [limits](simulation.md).

## Alternative searches

A signed-in buyer must still hold current source rights. The Finder rebuilds decisions before export, clarification or handoff. Downloads can contain authorized supplier names, commercial figures and case descriptions. Keep them private. See [review boundaries and evidence limits](alternatives.md#security-and-revision-lifecycle).

## Commercial confidentiality

Reservation boundaries, comparisons and reports of supplier responses are private to the authorized buyer. JSON and printed summaries contain private strategy. Keep them off supplier channels. The separate [unsent draft](negotiation.md#private-records-drafts-and-handoff) is rebuilt from a short allowlist and fixed questions. There is no negotiation delivery adapter.
