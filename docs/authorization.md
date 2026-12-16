# Authorization

| Capability in an organization | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| Read shared briefs and activity | Yes | Yes | Yes | Yes |
| Create drafts and edit own briefs | Yes | Yes | Yes | No |
| Edit other shared briefs | Yes | Yes | No | No |
| Read another person's private brief | No | No | No | No |
| Manage ordinary members and settings | Yes | Yes | No | No |
| Manage admins or transfer ownership | Yes | No | No | No |
| Manage private supplier records | Yes | Yes | No | No |

Account operations, accepting personal invitations, switching and leaving are distinct from mutating shared data. A viewer may create a separate organization. Personal workspaces never admit additional members.

Every workspace request validates the server session, then locks the session, user, preferences, selected tenant and membership in a PostgreSQL transaction. Browser actor and tenant values are stale-context checks only. Queries use the server-derived identity and require tenant membership plus creator or shared visibility. Writes recheck permissions and version. The same visibility predicate gates counts, search, pages, history and activity. Export further limits data to the current creator. Private pages render dynamically and API responses disable shared caching.

Row-level security is not enabled. The application role owns the local tables. Effective RLS would require separate non-owner runtime roles, transaction-local identity, policies for membership and invitations, and tests for pool reuse. Current tenant enforcement rests on services, query predicates, composite references and tests. Tenant-wide locking favors correctness over throughput.
