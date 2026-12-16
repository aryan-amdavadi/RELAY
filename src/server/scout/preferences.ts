import { z } from "zod";
import { policy } from "../../domain/scout/planning";
import { manager } from "../../domain/workspaces/policy";
import { ensure, type Context } from "../services/access";
import { key, lock } from "./core";
export async function getSettings(c: Context) {
  if (!manager(c.role)) return null;
  const {
    rows: [row],
  } = await c.db.query("select settings,version from scout_settings where org=$1", [c.org]);
  return { version: Number(row?.version ?? 0), settings: policy.parse(row?.settings ?? {}) };
}
export async function settings(c: Context, raw: unknown) {
  const x = z.strictObject({ version: z.int().nonnegative(), settings: policy }).parse(raw);
  ensure(manager(c.role) && (!x.settings.enabled || !c.personal));
  const existing = await getSettings(c);
  ensure(existing?.version === x.version, 409);
  const result = await c.db.query(
    `insert into scout_settings(org,version,settings) values($1,1,$2) on conflict(org) do update set settings=excluded.settings,version=scout_settings.version+1,updated=now() where scout_settings.version=$3`,
    [c.org, x.settings, x.version],
  );
  ensure(result.rowCount, 409);
  await c.db.query(
    "insert into audit(org,actor,kind) values($1,$2,'Communication preferences updated')",
    [c.org, c.uid],
  );
}
export async function block(c: Context, raw: unknown) {
  const x = key.parse(raw),
    r = await lock(c, x.id, "supplier", x.version);
  await c.db.query("update inquiry set blocked=true,version=version+1 where recipient=$1 and org=$2", [
    r.recipient,
    r.org,
  ]);
  await c.db.query("insert into audit(org,actor,kind,resource) values($1,$2,'Buyer blocked',$3)", [
    c.org,
    c.uid,
    x.id,
  ]);
}
