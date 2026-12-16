import { z } from "zod";
import { manager } from "../../domain/workspaces/policy";
import { ensure, type Context } from "../services/access";
import { joins, buyerScope, supplierScope } from "./inbox";
import type { Thread, Side } from "./core";
export async function notify(c: Context, r: Thread, side: Side, event: string) {
  const recipient = side === "buyer" ? r.recipient : r.org;
  await c.db.query(
    `insert into scout_notice(event,uid,org)
 select $1,m.uid,m.org from membership m join requirement r on r.org=$3 and r.id=$4
 left join scout_settings f on f.org=m.org
 where m.org=$2 and coalesce(f.settings->>'notifications','true')='true' and
 (case when $2=$3 then (not r.private or r.creator=m.uid) else m.role in ('OWNER','ADMIN') end)
 on conflict do nothing`,
    [event, recipient, r.org, r.brief],
  );
}
const scope = (
  c: Context,
) => `${joins} join inquiry_event e on e.inquiry=i.id join scout_notice n on n.event=e.id
 where n.org=$1 and n.uid=$2 and ((${buyerScope})${manager(c.role) && !c.personal ? " or (" + supplierScope + ")" : ""})`;
export async function notices(c: Context, page = 0) {
  const { rows } = await c.db.query<{
    id: string;
    event: string;
    kind: string;
    supplier: boolean;
    unread: number;
    seen: Date | null;
  }>(
    `select i.id,n.event,e.kind,i.recipient=$1 supplier,n.seen,(count(*) filter(where n.seen is null) over())::int unread ${scope(c)} order by n.created desc,n.event limit 11 offset $3`,
    [c.org, c.uid, z.int().min(0).max(10000).parse(page) * 10],
  );
  return { rows: rows.slice(0, 10), more: rows.length > 10, unread: rows[0]?.unread ?? 0 };
}
export async function mark(c: Context, raw: unknown) {
  const x = z.strictObject({ event: z.uuid() }).parse(raw);
  const result = await c.db.query(
    `update scout_notice set seen=coalesce(seen,now()) where org=$1 and uid=$2 and event=$3 and exists(select 1 ${scope(c)} and e.id=$3)`,
    [c.org, c.uid, x.event],
  );
  ensure(result.rowCount, 404);
}
