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
