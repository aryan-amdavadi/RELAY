import "server-only";
import { manager } from "../../domain/workspaces/policy";
import { change, defaults, settings } from "../../domain/intelligence/privacy";
import { ensure, type Context } from "../services/access";
export async function policy(c: Context) {
  const {
    rows: [p],
  } = await c.db.query("select settings,version from ai_policy where org=$1", [c.org]);
  const {
    rows: [a],
  } = await c.db.query("select permitted,version from ai_consent where org=$1 and uid=$2", [
    c.org,
    c.uid,
  ]);
  return {
    settings: p ? settings.parse(p.settings) : defaults,
    version: Number(p?.version ?? 0),
    consentVersion: Number(a?.version ?? 0),
    permitted: a?.permitted === true,
  };
}
export type Policy = Awaited<ReturnType<typeof policy>>;
export async function configure(c: Context, raw: unknown) {
  const x = change.parse(raw),
    p = await policy(c);
  if (x.action === "policy") {
    ensure(manager(c.role));
    ensure(p.version === x.version, 409);
    await c.db.query(
      "insert into ai_policy(org,settings,version) values($1,$2,1) on conflict(org) do update set version=ai_policy.version+1,settings=excluded.settings,updated=now()",
      [c.org, x.settings],
    );
  } else {
    ensure(x.version === p.consentVersion, 409);
    await c.db.query(
      "insert into ai_consent(org,uid,permitted,version) values($1,$2,$3,1) on conflict(org,uid) do update set version=ai_consent.version+1,permitted=excluded.permitted,updated=now()",
      [c.org, c.uid, x.permitted],
    );
  }
  const kind = x.action === "policy" ? "policy" : x.permitted ? "opt_in" : "revoke";
  await c.db.query("insert into audit(org,actor,kind) values($1,$2,$3)", [
    c.org,
    c.uid,
    "intelligence." + kind + ".v" + (x.version + 1),
  ]);
}
