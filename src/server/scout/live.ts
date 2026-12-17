import "server-only";
import { eligible, policy, target } from "../../domain/scout/planning";
import { request } from "../../domain/matching/contracts";
import { confirmed, publicRef } from "../matching/sources";
import { poolFor } from "../matching/pool";
import { metadata } from "../matching/records";
import { demand } from "../matching/map";
import { preferences } from "../services/settings";
import { ensure, type Context } from "../services/access";
export async function live(c: Context, raw: unknown, now: Date) {
  const x = target.parse(raw);
  const { intent, dna } = await confirmed(c, x.id, x.revision, x.version, true);
  const b = demand(intent),
    t = { asOf: now.toISOString(), timeZone: String((await preferences(c)).zone) };
  const { all, truncated, ids } = await poolFor(c, b, t, x.limit);
  const row = all.find((a) => a.ref === x.ref);
  const { ref, run, state, ...params } = x;
  const current = metadata(all, t, truncated, request.parse({ ...params, action: "start" })).state;
  ensure(row && state === current && row.complete && row.fresh === "CURRENT", 409);
  const { rows } = await c.db.query<{
    profile: string;
    recipient: string;
    settings: unknown;
    version: number;
  }>(
    `select p.profile,p.org recipient,p.version,f.settings from passport p join scout_settings f on f.org=p.org where p.id=any($1::text[]) and p.org<>$2 and exists(select 1 from match_run where org=$2 and brief=$3 and number=$4 and id=$5 and state=$6 and cap=$7)
 and not exists(select 1 from inquiry i where i.org=$2 and i.recipient=p.org and i.blocked) for share of f`,
    [ids, c.org, x.id, x.revision, run, state, x.limit],
  );
  const supplier = rows.find((a) => publicRef(a.profile) === ref);
  ensure(
    supplier &&
      supplier.version === row.publication &&
      eligible(policy.parse(supplier.settings), b, intent.fields.category.value, t.asOf),
    403,
  );
  return {
    x,
    intent,
    dna,
    row,
    b,
    t,
    profile: supplier.profile,
    recipient: supplier.recipient,
    rules: policy.parse(supplier.settings),
    preference: policy.parse(supplier.settings).preference,
  };
}
export type Live = Awaited<ReturnType<typeof live>>;
