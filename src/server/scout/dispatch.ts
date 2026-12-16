import { logEvent } from "./events";
import "server-only";
import { approval, current } from "./approval";
import { lock } from "./core";
import { internal } from "./provider";
import { ensure, type Context } from "../services/access";
import { limits } from "../../domain/scout/lifecycle";
export async function dispatch(c: Context, raw: unknown, now = new Date()) {
  const x = approval.parse(raw),
    r = await lock(c, x.id, "buyer");
  const s = await current(c, r, x.digest, now),
    p = s.dna.plan;
  const {
    rows: [a],
  } = await c.db.query<{ id: string; message: string | null }>(
    `select a.id,d.id message from inquiry_approval a left join inquiry_delivery d on d.approval=a.id and d.inquiry=a.inquiry and d.revision=a.revision
 where a.inquiry=$1 and a.revision=$2 and a.actor=$3 and a.digest=$4 and a.disclosure=$5 and a.id=$6 and a.recipient=$7 and a.channel=$8`,
    [r.id, r.revision, c.uid, x.digest, s.disclosure, p.approval, r.recipient, p.channel],
  );
  ensure(a, 409);
  if (a.message) return { message: a.message, status: "DELIVERED" };
  ensure(r.state === "APPROVED" && r.version === x.version && r.revision > r.sent, 409);
  // Workspace lock serializes buyer writes. Recipient lock serializes competing buyers.
  await c.db.query("select pg_advisory_xact_lock(hashtextextended($1,7))", [r.recipient]);
  const {
    rows: [usage],
  } = await c.db.query(
    `select count(*) filter(where i.org=$1) outgoing,count(*) filter(where d.recipient=$2) incoming,count(*) filter(where d.inquiry=$3) messages from inquiry_delivery d join inquiry i on i.id=d.inquiry where (i.org=$1 or d.recipient=$2) and (d.created>now()-interval '1 day' or d.inquiry=$3)`,
    [c.org, r.recipient, r.id],
  );
  ensure(
    +usage.outgoing < limits.workspace &&
      +usage.incoming < limits.supplier &&
      +usage.messages <= limits.followups,
    429,
  );
  const message = await internal.deliver(c, {
    id: r.id,
    revision: r.revision,
    approval: a.id,
    digest: x.digest,
    recipient: r.recipient,
    deadline: p.settings.due ? p.settings.due + "T23:59:59.999Z" : null,
  });
  await logEvent(c, r, "buyer", "DELIVERED");
  return { message, status: "DELIVERED" };
}
