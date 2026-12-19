# PostgreSQL

Development uses relay_dev on 127.0.0.1 port 55432. Tests use relay_test on port 55433. Each has its own role and secret. Compose runs PostgreSQL 17 with named volumes and health checks. If Docker is unavailable, the launcher creates independent SCRAM-protected native clusters under ignored .relay, bound to loopback. PostgreSQL 14.23 was tested locally. No reset command or production target is supported.

The server reuses a bounded pg pool with an idle timeout. Tests and CLI tools close pools on exit. The initial Drizzle schema defines 17 tables. Drizzle handles migrations, Better Auth persistence and capability writes. Parameterized pg queries implement the transactional workspace services. Tenant-scoped foreign keys bind revision, confirmation, draft and capability records to their parents. PostgreSQL bigint holds comparable paise with a safe-integer check. Validated JSONB retains full versioned intents. Timestamps are timezone aware.

Run `pnpm db:generate` after schema changes and review the SQL and metadata. Use Drizzle custom migrations for functions and triggers. Never change applied migrations. Apply with `pnpm db:migrate` separately on both targets. The initial migration defines tables and indexes. Migration 0001 adds transactional onboarding and backfills preexisting accounts. Migration 0002 selects the default workspace on session creation. The fresh-database test reapplies migrations to verify idempotence.

Optional `RELAY_TARGET=test pnpm db:seed` creates a synthetic non-login workspace. Tests use unique synthetic fixtures without truncating a database. The migration test only drops its own randomly named database after successful creation on the verified test cluster.

## Phase 04 upgrade

Phase 04 ended with 27 tables and five migrations. After starting the databases, run `pnpm db:migrate` and `RELAY_TARGET=test pnpm db:migrate`. Migration 0003 extends supplier, capability and evidence, preserving legacy rows as unmanaged. It adds supplier_revision, capability_revision, facility, production_resource, process_edge, capacity_entry, availability_window, review_grant, supplier_review and passport. Composite foreign keys constrain tenant relationships. A partial unique index prevents duplicate managed portals. Deleting a parent cascades owned records. Historical actor references can become null. Removing a team member does not transfer or delete organizational records. Attachment bytes require separate retention handling.

Portal mutations recheck the version under a row lock. Capacity, calendar and review history append. Saved passports include a private snapshot and a distinct public projection. The published revision pointer authorizes discovery. Migration 0004 adds the [catalog ordering index](supplier-performance.md). The upgrade test builds the three previous migrations in a temporary database and preserves an existing private supplier. Another test installs all migrations twice on an empty database.
## Phase 05 upgrade

30 application tables and eight migrations. Run both migration commands above. 0005 adds nullable JSONB dna to revision, capability_revision and passport. Existing snapshots remain intact with no backfill. It adds ai_policy (workspace version and settings), ai_consent (membership and personal version) and ai_usage (one attempt per row, indexed by workspace, actor and creation time). 0006 retains budget charges when a workspace disappears by nulling the organization reference. Deleting users nulls historical actors. Membership deletion cascades consent and workspace deletion cascades policy. 0007 adds the GIN claim-term index. See [query plans](intelligence-performance.md).

No vector extension required. RLS was considered and deferred. The current connection owns local objects. A separate non-bypass role plus pooled per-transaction context and independent isolation tests would be needed before relying on RLS. Application authorization is mandatory.

## Phase 06 upgrade

Migration 0008 adds match_run and shortlist for a total of 32 application tables and nine migrations. Both reference confirmation by organization, brief and revision, with cascading deletion and nullable historical actor references. The run signature deduplicates the same principal, filters, policy, revision and evaluated state. The indexed timeline stores an as-of instant, zone, versions, cap, truncation, filter digest and safe option and check identifiers with reason codes. It excludes text, prices, documents and profiles. Shortlist keys add the public supplier reference and retain a publication version. A changed version must be explicitly saved again. Withdrawn references are suppressed at read time. Failed transactions roll back without a resumable run. Historical metadata remains until cascading deletion. No new retention job.

Use both migration commands above. The disposable suite verifies installation twice and upgrades from three, five and eight migrations. The local service still enforces access in the application.
## Phase 07 upgrade

Migration 0009_scout adds eight application tables, bringing the total to 40 and the migration count to ten. Apply with `pnpm db:migrate` and `RELAY_TARGET=test pnpm db:migrate`. Existing databases retain all earlier tables and records. No backfill enables supplier participation.

| Table | Stored boundary |
|---|---|
| inquiry | One buyer confirmation and supplier publication, workspace pair, named campaign, version, latest draft and sent pointers, current response and lifecycle |
| inquiry_revision | Immutable per-thread revision, private DNA and two integrity digests |
| inquiry_approval | One actor-bound decision per revision and recipient |
| inquiry_delivery | Unique token and one receipt per approved revision, linked to the same recipient |
| inquiry_response | Submitted revisions, unique sequence and idempotency key within a thread |
| inquiry_event | Revision-scoped shared and buyer-only events including evaluation records |
| scout_settings | Versioned workspace participation, restrictions and notification preferences |
| scout_notice | Per-event workspace membership with read time |

Foreign keys bind confirmed requirements and supplier passports. Membership deletion removes personal notices. Historical actor columns may become null. See [retention](privacy-and-security.md). Tests apply the full set twice and upgrade disposable databases at migration counts 3, 5, 8 and 9. No RLS policies were added or tested.

## Structured offers

Migration 0010 adds a partial unique index on inquiry and decision key for buyer OFFER_RECHECK events. Version 1 terms are optional inside the existing draft and submitted quote JSON. No columns or historical prices are backfilled. Existing inquiry, delivery and response references, authorization and deletion rules remain in force. An export writes a scoped audit event and recomputes the result. A correction appends a submission. A separate decision key preserves earlier results. On a new local installation follow the normal migration steps. For validation use only relay_test and generated disposable databases. PostgreSQL row-level security remains deferred.

## Coalition migration

Migration 0011 adds coalition_plan with a composite reference to the confirmed brief and a unique revision within each tenant, brief and confirmation number. Application writes append reviewed or archived records. Snapshot digests detect accidental drift. There is no database prohibition on privileged updates. Existing inquiries receive scope `whole`. Scoped inquiries include an opaque assignment binding in their uniqueness key. Disposable tests apply the full chain twice and upgrade installations through Phase 08, preserving the old quotation and scope. See [retention and limits](coalition.md).

## 0012 · Simulation revisions

The thirteenth migration adds `simulation_run` with an organization-scoped request key, parent plan foreign key and unique revision per plan. Parent and organization deletion cascade, while actor deletion clears attribution. Apply migrations to the intended database only after backup. Automated checks use relay_test and disposable fresh and upgrade databases. No owner reset. See [retention and retry behavior](simulation.md).

## Phase 11 upgrade

Migration 0013 adds the private alternative_run history table with scoped plan references and request uniqueness. The isolated test chain now has 14 migrations and 43 application tables. No owner database migration was performed. See [revision semantics](alternatives.md#security-and-revision-lifecycle).

## Phase 12 upgrade

Migration 0014 adds `negotiation_run`. Organization, confirmation and response deletions cascade. Actor deletion clears attribution. A session has unique organization, actor and revision coordinates and requests are unique per organization. See [operating instructions](negotiation.md#migration-validation-and-benchmarks) for the 15-migration test chain and deployment limits.
