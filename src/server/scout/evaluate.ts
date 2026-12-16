import { z } from "zod";
import { response, type Reply } from "../../domain/scout/answers";
import { terminal } from "../../domain/scout/lifecycle";
import { recheck } from "../../domain/scout/recheck";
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
  ensure(r.active && !terminal(r.state) && r.sent === r.revision, 409);
  const [item, previous] = await latest(c, r);
  ensure(item && item.revision === r.sent && item.number === r.response, 409);
  const l = await live(c, r.target, now),
    s = await snapshot(c, r, r.sent);
  ensure(l.profile === r.profile && l.row.publication === r.publication, 409);
  const result = recheck(
    l.b,
    l.row.checks,
    s.dna.visible,
    response.parse(item.payload),
    l.t,
    item.created.toISOString(),
    previous?.payload,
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
export async function withdraw(c: Context, raw: unknown) {
  const x = key.parse(raw),
    r = await lock(c, x.id, "supplier", x.version);
  ensure(r.active && !terminal(r.state), 409);
  await c.db.query(
    "update inquiry set active=false,state='UNDER_REVIEW',version=version+1,updated=now() where id=$1",
    [r.id],
  );
  await c.db.query(
    "insert into inquiry_event(inquiry,revision,actor,kind,side,audience,body) values($1,$2,$3,'WITHDRAWN','supplier','both',$4)",
    [r.id, r.sent, c.uid, { response: r.response }],
  );
}
