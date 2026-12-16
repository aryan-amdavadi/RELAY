import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { key, lock, type Thread, type Side } from "./core";
import { terminal, limits } from "../../domain/scout/lifecycle";
import { live } from "./live";
import { notify } from "./notices";
export async function logEvent(
  c: Context,
  r: Thread,
  side: Side,
  kind: string,
  audience: "buyer" | "both" = "both",
  body: object = {},
) {
  const {
    rows: [e],
  } = await c.db.query(
    "insert into inquiry_event(inquiry,revision,actor,kind,side,audience,body) values($1,$2,$3,$4,$5,$6,$7) returning id",
    [r.id, r.revision, c.uid, kind, side, audience, body],
  );
  await c.db.query("insert into audit(org,actor,kind,resource) values($1,$2,$3,$4)", [
    c.org,
    c.uid,
    "Inquiry " + kind,
    r.id,
  ]);
  if (audience === "both") await notify(c, r, side, e.id);
  return e.id as string;
}
const side = z.enum(["buyer", "supplier"]);
const message = key.extend({
  side,
  body: z.string().trim().min(1).max(limits.message),
  explicit: z.literal(true),
});
export async function clarify(c: Context, raw: unknown, now = new Date()) {
  const x = message.parse(raw),
    r = await lock(c, x.id, x.side, x.version);
  ensure(
    !terminal(r.state) && r.sent === r.revision && !r.blocked && (!r.deadline || r.deadline >= now),
    409,
  );
  if (x.side === "buyer") {
    ensure(r.state === "AWAITING_BUYER_CLARIFICATION", 409);
    await live(c, r.target, now);
  }
  const count = await c.db.query(
    "select count(*)::int n from inquiry_event where inquiry=$1 and side=$2 and kind in ('CLARIFICATION','REPLY')",
    [r.id, x.side],
  );
  ensure(count.rows[0].n < 10, 429);
  const buyer = x.side === "buyer";
  await logEvent(c, r, x.side, buyer ? "REPLY" : "CLARIFICATION", "both", { text: x.body });
  await c.db.query("update inquiry set state=$2,updated=now(),version=version+1 where id=$1", [
    r.id,
    buyer ? "UNDER_REVIEW" : "AWAITING_BUYER_CLARIFICATION",
  ]);
  return { version: r.version + 1 };
}
export async function timeline(c: Context, raw: unknown) {
  const x = z.strictObject({ id: z.uuid(), side, page: z.int().min(0).max(5000).default(0) }).parse(raw);
  const r = await lock(c, x.id, x.side);
  const rows = await c.db.query<{
    kind: string;
    side: Side;
    created: Date;
    revision: number;
    text: string | null;
  }>(
    `select kind,side,created,revision,body->>'text' as text from inquiry_event where inquiry=$1 and audience in ('both',$2) order by created desc,id limit 21 offset $3`,
    [r.id, x.side, x.page * 20],
  );
  return { events: rows.rows.slice(0, 20), more: rows.rows.length > 20 };
}
