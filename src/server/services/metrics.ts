import "server-only";
import { type Context, ensure } from "./access";
import { manager } from "../../domain/workspaces/policy";
export async function metrics(c: Context, id: string) {
  ensure(!c.personal && manager(c.role));
  const args = [c.org, id];
  const {
    rows: [counts],
  } = await c.db.query<{
    active: number;
    draft: number;

    expiring: number;
    declarations: number;
  }>(
    `select
count(*) filter(where spec->>'status'='ACTIVE')::int active,
count(*) filter(where spec->>'status'='DRAFT')::int draft,

(select count(*)::int from evidence e join capability k on e.org=k.org and e.capability=k.id where k.org=$1 and k.profile=$2 and e.expires between now() and now()+interval '14 days') expiring,
(select count(*)::int from availability_window where org=$1 and profile=$2) declarations
from capability where org=$1 and profile=$2`,
    args,
  );
  const { rows } = await c.db.query<{ kind: string; created: Date; id: string }>(
    "select id,kind,created from activity where org=$1 and resource=$2 order by created desc,id limit 30",
    args,
  );
  return { counts, rows };
}
import { proofs } from "./vault";
import { planning } from "./planning";
import type { Profile } from "./portal";
import { freshness, intervals, proofStatus } from "../../domain/evidence/freshness";
export async function reviewDue(c: Context, p: Profile, now = new Date()) {
  const { items, entries, windows } = await planning(c, p);
  const evidence = await proofs(c, p);
  const due = new Map<string, string>();
  for (const i of items) if (freshness(i, now) !== "CURRENT") due.set(i.id, "Claim " + freshness(i, now));
  for (const e of evidence)
    if (proofStatus(e, now).fresh !== "CURRENT")
      due.set(e.capability, "Evidence " + proofStatus(e, now).fresh);
  for (const a of [...entries, ...windows])
    if (
      a.to >= now.toISOString().slice(0, 10) &&
      freshness({ observed: new Date(a.observed), expires: null }, now, intervals.availability) !==
        "CURRENT"
    )
      due.set(a.capability, "Reconfirm capacity or schedule");
  return items
    .filter((i) => due.has(i.id))
    .map((i) => ({ id: i.id, name: i.process, reason: due.get(i.id) }));
}
