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

## Supplier boundaries

| Operation | Authorized identity |
| --- | --- |
| Create or manage supplier, resources, graph, vault, schedules and passport | Active nonpersonal owner or admin |
| Publish or withdraw | Same manager with current version and explicit publication approval |
| Read internal summaries | Current members when the profile allows sharing and an active claim is marked workspace-only |
| Search catalog | Any authenticated workspace member, including personal buyers |
| Review or download assigned evidence | Explicit verified synthetic reviewer with that proof grant and no supplier membership or supplier revision authorship |
| Suspend, dispute or reinstate | Separate synthetic moderation grant scoped to that supplier, with the same exclusions |

An ordinary membership never grants platform review rights. Internal summaries exclude administrative contacts, source text and attachments. A suspended supplier cannot republish through ordinary routes. An authorized operator must reinstate privately. Review and catalog operations use separate authorization paths. PostgreSQL RLS remains disabled.
## Intelligence

The authenticated intelligence endpoint accepts a saved editable brief or a manager-owned capability with the current version. It compares the approved preview to the stored description, refuses stale or archived resources and rechecks the locked workspace before each transmission. Provider and credentials come from server configuration. Managers control allowed tasks and inspect workspace totals. Members control their own consent and see only their own totals. Exports use the same scopes. All members can query current publications and run fixed lab examples. There is no lab upload or administration endpoint.

## Matching

Each POST requires a same-origin session. Actor and expected workspace must match the freshly locked server context. Current resource visibility gates reads, history and comparison. Creating a run or editing the revision's shared shortlist also requires the existing resource edit right. A private brief stays creator-only even for another workspace owner. The UI starts from an editable confirmed brief. Read-only members cannot initiate runs.

The publication pointer conveys no buyer permission to supplier staff. Buyer mode uses the same published fields even for a supplier manager. The server checks eligibility before limits and again at hydration under share locks. It reconstructs visible results, filter choices, counts and shortlist membership on each request. History lists run references and times only. No matching export, shared result cache, new platform role or RLS policy. See [lifecycle limits](matching.md).
## Scout

The server derives the actor from the session and checks the submitted workspace against the active membership. All POST requests require the same origin, authenticated identity, bounded body and a supported command. Buyer history and export require current brief visibility. A private brief remains creator-only. Changes require the brief edit right and a current version. Approval and sending require the same buyer actor. Rebuilding live results checks confirmed revision, publication, current supplier preferences, block state and result identity.

Only recipient managers of managed, published or active private organizations see their delivered snapshots or respond. Publication withdrawal stops new delivery. Suspension removes access. A buyer cannot read a response draft. Campaign history and comparison use the same buyer visibility boundary. A supplier cannot retrieve a competing thread. Shared notifications are filtered again on each read and mark operation. No direct object identifier grants access. See [Scout](scout.md).

## Coalition planning

The buyer identity and expected workspace are resolved on each operation. Brief readers may preview, open or export authorized current results. Review, search, comparison, revision, scoped draft, refresh and archive require current edit authority. Supplier managers see only internal task deliveries under Scout recipient controls. They cannot open buyer plans through a task ID. The [planning guide](coalition.md) describes revalidation and historical access.

## Simulation access

Every operation resolves the current confirmed brief and reviewed selection under the expected membership, including export, history and comparison. Saves and unsent drafts require edit authority. Recheck scope, active publications, applicable responses, stamps and role before returning results. A fingerprint alone never conveys access. Reject stale comparisons as a unit. See [simulation](simulation.md).

## Alternative reviews

A current authorized buyer can open or view an actor-specific search on the matching plan and simulation. All other operations, including export, require edit access. No search grants access to a supplier workspace. Approval binds the actor, saved parent, evidence stamp, settings and candidate. It authorizes exploration only. See [Alternative Finder](alternatives.md).

## Private negotiation reviews

The review requires both current authority over every source and an actor match within the active organization. Session identifiers, exported keys and approval proofs confer no access. The service checks the latest parent, regenerated result and explicit intent before an approval, unsent draft save, response or advisory handoff. See [the review lifecycle](negotiation.md#private-records-drafts-and-handoff).
