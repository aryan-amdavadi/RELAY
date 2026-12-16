import { privatePage } from "@/features/workspaces/Shell";
import { Command } from "@/features/workspaces/Controls";
import { manager, mayManage } from "@/domain/workspaces/policy";
export default function Page() {
  return privatePage("Team", async (c, scope) => {
    const { rows: roster } = await c.db.query(
      `select u.id,u.name,m.role from membership m join "user" u on m.uid=u.id where m.org=$1 order by m.joined`,
      [c.org],
    );
    const incoming = c.verified
      ? (
          await c.db.query(
            `select i.id,o.name,i.role,i.expires from invitation i join organization o on i.org=o.id where i.email=$1 and i.revoked is null and i.accepted is null and i.expires>now()`,
            [c.email],
          )
        ).rows
      : [];
    const outgoing =
      manager(c.role) && !c.personal
        ? (
            await c.db.query(
              "select id,email,role,expires from invitation where org=$1 and accepted is null and revoked is null and expires>now()",
              [c.org],
            )
          ).rows
        : [];
    const roles = (value = "MEMBER") => (
      <select aria-label="Member role" defaultValue={value} name="role">
        <option>VIEWER</option>
        <option>MEMBER</option>
        {c.role === "OWNER" && <option>ADMIN</option>}
      </select>
    );
    return (
      <>
        <section className="panel block-pad">
          <h2>Create an organization</h2>
          <Command
            scope={scope}
            action={{ type: "createOrg" }}
            submit="Create organization"
            go="/dashboard"
          >
            <input
              name="name"
              required
              maxLength={80}
              aria-label="Organization name"
              placeholder="Organization name"
            />
          </Command>
        </section>
        <section className="panel block-pad">
          <h2>Invitations</h2>
          {!c.verified ? (
            <p>
              Acceptance requires a verified address. Ask the local operator to verify your synthetic
              test account.
            </p>
          ) : (
            !incoming.length && <p>No pending invitations.</p>
          )}
          {incoming.map((i) => (
            <Command
              scope={scope}
              action={{ type: "accept", id: i.id }}
              go="/dashboard"
              submit="Accept invitation"
              key={i.id}
            >
              {i.name} · {i.role} · Expires {i.expires.toISOString()}
            </Command>
          ))}
        </section>
        {!c.personal && (
          <section className="panel block-pad">
            <h2>Members</h2>
            {roster.map((m) => (
              <div key={m.id} className="entry">
                <strong>
                  {m.name} · {m.role}
                </strong>
                {mayManage(c.role, m.role) && (
                  <>
                    <Command scope={scope} action={{ type: "role", id: m.id }} submit="Change role">
                      {roles(m.role)}
                    </Command>
                    <Command
                      scope={scope}
                      action={{ type: "remove", id: m.id }}
                      submit="Remove member"
                      confirm={"Remove " + m.name + " from this organization?"}
                    />
                  </>
                )}
                {c.role === "OWNER" && c.uid !== m.id && (
                  <Command
                    scope={scope}
                    action={{ type: "transfer", id: m.id }}
                    submit="Transfer ownership"
                    confirm={"Make " + m.name + " the owner? You will become an admin."}
                  />
                )}
              </div>
            ))}
            {c.role !== "OWNER" && (
              <Command
                scope={scope}
                action={{ type: "leave" }}
                submit="Leave organization"
                confirm="Leave this organization and lose access?"
                go="/dashboard"
              />
            )}
          </section>
        )}
        {!c.personal && manager(c.role) && (
          <section className="panel block-pad">
            <h2>Invite a member</h2>
            <p className="muted">
              Available to the verified recipient in Team for seven days. No email is sent.
            </p>
            <Command scope={scope} action={{ type: "invite" }} submit="Create invitation">
              <input
                type="email"
                required
                name="email"
                aria-label="Member email"
                placeholder="Email address"
              />
              {roles()}
            </Command>
            {outgoing
              .filter((i) => mayManage(c.role, i.role))
              .map((i) => (
                <Command
                  key={i.id}
                  scope={scope}
                  action={{ type: "revoke", id: i.id }}
                  submit="Revoke invitation"
                >
                  {i.email} · {i.role}
                </Command>
              ))}
          </section>
        )}
      </>
    );
  });
}
