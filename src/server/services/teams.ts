import "server-only";
import { z } from "zod";
import { type Context, ensure, event } from "./access";
import { mayManage, manager } from "../../domain/workspaces/policy";

const name = z.string().trim().min(1).max(80);
const role = z.enum(["ADMIN", "MEMBER", "VIEWER"]);
const id = z.string().min(1).max(128);
export const teamAction = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("createOrg"), name }),
  z.strictObject({ type: z.literal("rename"), name }),
  z.strictObject({ type: z.literal("switch"), id }),
  z.strictObject({ type: z.literal("invite"), email: z.email().max(254).toLowerCase(), role }),
  z.strictObject({ type: z.literal("role"), id, role }),
  z.strictObject({ type: z.enum(["accept", "revoke", "transfer", "remove"]), id }),
  z.strictObject({ type: z.literal("leave") }),
]);
export async function switchTo(c: Context, target: string) {
  const result = await c.db.query(
    "update preferences set active=$1 where uid=$2 and exists(select 1 from membership where org=$1 and uid=$2)",
    [target, c.uid],
  );
  ensure(result.rowCount);
  return target;
}
export async function team(c: Context, raw: unknown) {
  const a = teamAction.parse(raw);
  const { org, db, uid } = c;
  if (a.type === "switch") return switchTo(c, a.id);
  if (a.type === "createOrg") {
    const {
      rows: [row],
    } = await db.query("insert into organization(name) values($1) returning id", [a.name]);
    await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')", [row.id, uid]);
    await event({ ...c, org: row.id }, "Workspace created");
    return switchTo(c, row.id);
  }
  if (a.type === "accept") {
    ensure(c.verified);
    const {
      rows: [inv],
    } = await db.query(
      "update invitation set accepted=now() where id=$1 and email=$2 and accepted is null and revoked is null and expires>now() returning org,role",
      [a.id, c.email],
    );
    ensure(inv);
    await db.query("insert into membership(org,uid,role) values($1,$2,$3)", [inv.org, uid, inv.role]);
    await event({ ...c, org: inv.org }, "Invitation accepted");
    return switchTo(c, inv.org);
  }
  ensure(!c.personal);
  if (a.type === "rename") {
    ensure(manager(c.role));
    await db.query('update organization set name=$1,"updatedAt"=now() where id=$2', [a.name, org]);
    await event(c, "Workspace renamed");
    return;
  }
  if (a.type === "invite") {
    ensure(mayManage(c.role, a.role) && a.email !== c.email);
    const result = await db.query(
      `insert into invitation(org,email,role,sender,expires)
      select $1,$2,$3,$4,now()+interval '7 days' where not exists
      (select 1 from invitation where org=$1 and email=$2 and accepted is null and revoked is null and expires>now())
      and not exists(select 1 from membership m join "user" u on u.id=m.uid where m.org=$1 and u.email=$2) returning id`,
      [org, a.email, a.role, uid],
    );
    ensure(result.rowCount, 409);
    await event(c, "Member invited");
    return result.rows[0].id as string;
  }
  if (a.type === "revoke") {
    ensure(manager(c.role));
    const r = await db.query(
      "update invitation set revoked=now() where org=$1 and id=$2 and accepted is null and revoked is null returning role",
      [org, a.id],
    );
    ensure(r.rows[0] && mayManage(c.role, r.rows[0].role));
    await event(c, "Invitation revoked");
    return;
  }
  const target = a.type === "leave" ? uid : a.id;
  const {
    rows: [m],
  } = await db.query("select role from membership where org=$1 and uid=$2 for update", [org, target]);
  ensure(m && m.role !== "OWNER");
  if (a.type === "transfer") {
    ensure(c.role === "OWNER" && uid !== target);
    await db.query("update membership set role='ADMIN' where org=$1 and uid=$2", [org, uid]);
    await db.query("update membership set role='OWNER' where org=$1 and uid=$2", [org, target]);
    await event(c, "Ownership transferred");
    return;
  }
  ensure(a.type === "leave" || mayManage(c.role, m.role));
  if (a.type === "role") {
    ensure(mayManage(c.role, a.role));
    await db.query("update membership set role=$3 where org=$1 and uid=$2", [org, target, a.role]);
    await event(c, "Role changed");
    return;
  }
  await db.query("delete from membership where org=$1 and uid=$2", [org, target]);
  await db.query("update invitation set revoked=now() where org=$1 and sender=$2 and accepted is null", [
    org,
    target,
  ]);
  await event(c, a.type === "leave" ? "Member left" : "Member removed");
}
