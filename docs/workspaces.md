# Workspaces

A PostgreSQL insert trigger creates one personal workspace, owner membership and preferences per account. Unique personal ownership prevents duplicates. The active workspace is account-wide. A new session selects the default. Switching verifies membership and reloads the dashboard. Removed members fall back to an authorized default or personal workspace. Older tabs must reload if the server rejects an outdated workspace.

Create an organization under Team. Invite a synthetic email and select a role. The intended verified user can accept under Team for seven days. A conditional database update consumes a pending invitation only once. Revocation, expiry, mismatched email and unverified status prevent acceptance. No invitation link or message is sent.

Owners can transfer to a current member. A transaction demotes the outgoing owner to admin and promotes the successor. A partial unique index permits only one owner. Owners cannot leave or delete accounts until shared ownership is transferred. Managers can rename shared workspaces from Settings. Members can leave. Private briefs in a former team become inaccessible until membership is restored or the account is deleted.

Settings store name, default workspace, draft visibility and language, currency and timezone choices. Localization preferences are recorded only. Money remains INR and the compiler uses Kolkata dates.
