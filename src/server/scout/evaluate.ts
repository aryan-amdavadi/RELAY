import { z } from "zod";
import { response, type Reply } from "../../domain/scout/answers";
import { terminal } from "../../domain/scout/lifecycle";
import type { Preview } from "../../domain/scout/disclosure";
import { recheck, reconcile } from "../../domain/scout/recheck";
import { ensure, type Context } from "../services/access";
import { live } from "./live";
import { lock, key, snapshot, type Thread } from "./core";
export type Submitted = { id: string; revision: number; number: number; payload: Reply; created: Date };
export async function latest(c: Context, r: Thread) {
  const rows = await c.db.query<Submitted>(
    "select id,revision,number,payload,created from inquiry_response where inquiry=$1 order by number desc limit 2",
    [r.id],
  );
  return rows.rows;
}
export async function inspect(c: Context, r: Thread, now: Date) {
  ensure(r.scope === "whole" && r.active && !terminal(r.state) && r.sent === r.revision, 409);
  const entries = await evidence(c, r),
    item = entries[0];
  ensure(item && item.revision === r.sent && item.number === r.response, 409);
  const l = await live(c, r.target, now),
    s = await snapshot(c, r, r.sent);
  ensure(l.profile === r.profile && l.row.publication === r.publication, 409);
  const result = reconcile(
    entries.map((entry) => ({
      source: entry.id,
      number: entry.number,
      result: recheck(
        l.b,
        l.row.checks,
        entry === item ? s.dna.visible : entry.visible,
        response.parse(entry.payload),
        l.t,
        entry.created.toISOString(),
        entry.prior,
      ),
    })),
  );
  return { result, l, item };
}
export async function evaluateReply(c: Context, raw: unknown, now = new Date()) {
  const x = key.extend({ response: z.int().positive(), reviewed: z.literal(true) }).parse(raw);
  const r = await lock(c, x.id, "buyer", x.version);
  ensure(r.response === x.response, 409);
  const { result, item } = await inspect(c, r, now);
  ensure(!result.expired, 409);
  const body = { ...result, response: item.number, source: item.id, asOf: now.toISOString() };
  await c.db.query(
    "insert into inquiry_event(inquiry,revision,actor,kind,side,audience,body) values($1,$2,$3,'REEVALUATED','buyer','buyer',$4)",
    [r.id, r.sent, c.uid, body],
  );
  return body;
}
import { logEvent } from "./events";
export async function withdraw(c: Context, raw: unknown) {
  const x = key.parse(raw),
    r = await lock(c, x.id, "supplier", x.version);
  ensure(r.active && !terminal(r.state), 409);
  await c.db.query(
    "update inquiry set active=false,state='UNDER_REVIEW',version=version+1,updated=now() where id=$1",
    [r.id],
  );
  await logEvent(c, { ...r, revision: r.sent }, "supplier", "WITHDRAWN", "both", {
    response: r.response,
  });
}
// Take only the latest submission per delivered revision. An explicit
// withdrawal or correction cannot resurrect an older submission.
export async function evidence(c: Context, r: Thread) {
  const { rows } = await c.db.query<Submitted & { visible: Preview; prior?: Reply }>(
    `
select chosen.*,v.dna->'visible' visible, prior.payload prior from
(select distinct on (revision) id,revision,number,created,payload from inquiry_response
where inquiry=$1 and revision<=$2 order by revision desc,number desc limit 4) chosen
join inquiry_revision v on v.inquiry=$1 and v.revision=chosen.revision
join inquiry_delivery d on d.inquiry=$1 and d.revision=chosen.revision
left join inquiry_response prior on prior.inquiry=$1 and prior.number=chosen.number-1
where not exists(select 1 from inquiry_event e where e.inquiry=$1 and e.kind='WITHDRAWN' and e.body->>'response'=chosen.number::text)
order by chosen.revision desc`,
    [r.id, r.sent],
  );
  for (const entry of rows)
    ensure(entry.visible.reference === r.id && entry.visible.revision === entry.revision, 409);
  return rows;
}
