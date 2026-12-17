import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { manager } from "../../domain/workspaces/policy";
import { terminal } from "../../domain/scout/lifecycle";
import { lock, snapshot } from "./core";
export const side = z.enum(["buyer", "supplier"]);
export const query = z.strictObject({
  side,
  page: z.int().min(0).max(10000).default(0),
  exact: z.boolean().default(false),
  search: z.string().trim().max(80).default(""),
  status: z
    .enum([
      "",
      "DRAFT",
      "APPROVED",
      "DISPATCHED",
      "UNDER_REVIEW",
      "AWAITING_BUYER_CLARIFICATION",
      "RESPONSE_RECEIVED",
      "PARTIALLY_ANSWERED",
      "DECLINED",
      "CANCELLED",
      "CLOSED",
      "EXPIRED",
      "RESPONSE_DRAFT",
    ])
    .default(""),
});
export type Summary = {
  id: string;
  name: string;
  campaign: string;
  state: string;
  unread: boolean;
  revision: number;
  deadline: Date | null;
  delivered: boolean;
  answered: boolean;
  hasDraft: boolean;
  brief: string | null;
  number: number | null;
};
export const buyerScope = "i.org=$1 and (r.creator=$2 or not r.private)";
export const supplierScope =
  "i.recipient=$1 and i.sent>0 and p.lifecycle in ('PUBLISHED','ACTIVE_PRIVATE') and p.managed";
export const joins =
  "from inquiry i join requirement r on r.org=i.org and r.id=i.brief join supplier p on p.id=i.profile and p.org=i.recipient";
export async function inbox(c: Context, raw: unknown) {
  const x = query.parse(raw),
    buyer = x.side === "buyer";
  if (!buyer) ensure(manager(c.role) && !c.personal);
  const { rows } = await c.db.query<Summary>(
    `select * from (select i.id,
 case when $3 then v.dna->'visible'->>'recipient' else v.dna->'visible'->'fields'->>'product' end as name,
 case when $3 then i.campaign else '' end campaign,
 case when i.state not in ('CANCELLED','CLOSED','DECLINED') and i.deadline<now() then 'EXPIRED' when not $3 and i.state in ('DRAFT','APPROVED') then 'UNDER_REVIEW' else i.state end state,
 i.opened is null and not $3 unread,case when $3 then i.revision else i.sent end revision,
 i.deadline,i.sent>0 delivered,i.active answered,not $3 and i.draft is not null "hasDraft",case when $3 then i.brief end brief,case when $3 then i.number end number,i.updated
 ${joins} join inquiry_revision v on v.inquiry=i.id and v.revision=case when $3 then i.revision else i.sent end
 where ${buyer ? buyerScope : supplierScope + " and $2::text is not null"}) t
 where ($4='' or state=$4 or ($4='RESPONSE_DRAFT' and "hasDraft")) and ${x.exact ? "id=$5" : "(strpos(lower(name||' '||campaign||' '||id),lower($5))>0)"}
 order by updated desc,id limit 11 offset $6`,
    [c.org, c.uid, buyer, x.status, x.exact ? x.search.toLowerCase() : x.search, x.page * 10],
  );
  return { rows: rows.slice(0, 10), more: rows.length > 10 };
}
export const item = z.strictObject({ id: z.uuid(), side });
export async function detail(c: Context, raw: unknown, now = new Date()) {
  const { id, side } = item.parse(raw),
    buyer = side === "buyer",
    r = await lock(c, id, side);
  const s = await snapshot(c, r, buyer ? r.revision : r.sent);
  if (!buyer && !r.opened) await c.db.query("update inquiry set opened=now() where id=$1", [id]);
  const state =
    !terminal(r.state) && r.deadline && r.deadline < now
      ? "EXPIRED"
      : !buyer && ["DRAFT", "APPROVED"].includes(r.state)
        ? "UNDER_REVIEW"
        : r.state;
  return {
    id,
    version: r.version,
    state,
    visible: s.dna.visible,
    delivered: r.sent > 0,
    read: !buyer || !!r.opened,
    draft: buyer ? null : r.draft,
    review: buyer
      ? { digest: s.digest, plan: s.dna.plan, campaign: r.campaign, preference: s.dna.preference }
      : null,
    active: r.active,
    response: r.response,
  };
}
