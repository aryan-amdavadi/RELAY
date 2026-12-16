import "server-only";
import type { PoolClient } from "pg";
import { pool } from "../db";
import type { Role } from "../../domain/workspaces/policy";

export class Denied extends Error {
  constructor(readonly status = 403) {
    super("Operation unavailable");
  }
}
export function ensure(condition: unknown, status = 403): asserts condition {
  if (!condition) throw new Denied(status);
}
export type Identity = { uid: string; sid: string };
export type Context = Identity & {
  db: PoolClient;
  org: string;
  role: Role;
  personal: boolean;
  email: string;
  verified: boolean;
  name: string;
};
export async function workspace<T>(
  id: Identity,
  expected: string | null,
  fn: (c: Context) => Promise<T>,
) {
  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    const {
      rows: [me],
    } = await db.query(
      `select u.name,u.email,u."emailVerified" verified,p.active,p.home from "user" u
      join session s on s."userId"=u.id join preferences p on p.uid=u.id
      where s.id=$1 and u.id=$2 and s."expiresAt">now() for share of s,u for update of p`,
      [id.sid, id.uid],
    );
    ensure(me, 401);
    const {
      rows: [tenant],
    } = await db.query(
      `select o.id,o.personal from organization o join membership m on m.org=o.id
      where m.uid=$1 and (o.personal=$1 or o.id=$2 or o.id=$3)
      order by (o.id=$2) desc nulls last,(o.id=$3) desc nulls last limit 1 for update of o`,
      [id.uid, me.active, me.home],
    );
    ensure(tenant && (!expected || expected === tenant.id));
    const {
      rows: [member],
    } = await db.query("select role from membership where org=$1 and uid=$2 for share", [
      tenant.id,
      id.uid,
    ]);
    ensure(member && (!tenant.personal || tenant.personal === id.uid));
    const value = await fn({
      ...id,
      db,
      org: tenant.id,
      personal: !!tenant.personal,
      role: member.role,
      email: me.email,
      verified: me.verified,
      name: me.name,
    });
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export async function event(c: Context, kind: string, resource: string | null = null) {
  for (const table of ["activity", "audit"]) {
    await c.db.query("insert into " + table + "(org,actor,kind,resource) values($1,$2,$3,$4)", [
      c.org,
      c.uid,
      kind,
      resource,
    ]);
  }
}
