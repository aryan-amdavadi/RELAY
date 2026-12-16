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
