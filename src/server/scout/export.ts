import { type Context } from "../services/access";
import { item } from "./inbox";
import { lock } from "./core";
export async function exportRecord(c: Context, raw: unknown) {
  const x = item.parse(raw),
    r = await lock(c, x.id, x.side),
    buyer = x.side === "buyer";
  const revisions = await c.db.query(
    `select v.revision,v.created,v.dna->'visible' as content,d.completed delivered,case when $2 then a.created end approved
 from inquiry_revision v left join inquiry_delivery d using(inquiry,revision) left join inquiry_approval a using(inquiry,revision)
 where v.inquiry=$1 and ($2 or d.id is not null) order by v.revision`,
    [r.id, buyer],
  );
  const responses = await c.db.query(
    "select revision,number,payload,created from inquiry_response where inquiry=$1 order by number",
    [r.id],
  );
  const events = await c.db.query(
    "select revision,side,kind,created,body from inquiry_event where inquiry=$1 and audience in ('both',$2) order by created,id",
    [r.id, x.side],
  );
  await c.db.query("insert into audit(org,actor,kind,resource) values($1,$2,'Inquiry export',$3)", [
    c.org,
    c.uid,
    r.id,
  ]);
  return {
    schema: 1,
    id: r.id,
    activeResponse: r.active ? r.response : null,
    revisions: revisions.rows,
    responses: responses.rows,
    events: events.rows,
  };
}
