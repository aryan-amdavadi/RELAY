import "server-only";
import { z } from "zod";
import { type Context, ensure, event } from "./access";
import { decision, verdict } from "../../domain/evidence/review";
import { vault, digest } from "../storage/vault";
const eligible = `g.uid=$1 and p.managed and not exists(select 1 from membership m where m.org=p.org and m.uid=$1)
and not exists(select 1 from supplier_revision r where r.profile=p.id and r.actor=$1)`;
export async function assignments(c: Context) {
  ensure(c.verified && c.email.endsWith("@example.test"));
  return (
    await c.db.query<{
      id: string;
      name: string;
      scope: string;
      review: string;
      version: number;
      expires: Date;
      process: string;
    }>(
      `select e.id,p.name,e.scope,e.review,p.version,e.expires,k.process from review_grant g join supplier p on p.org=g.org and p.id=g.profile join capability k on k.org=p.org and k.profile=p.id join evidence e on e.org=p.org and e.capability=k.id and g.scope='proof:'||e.id where ${eligible}`,
      [c.uid],
    )
  ).rows;
}
async function assigned(c: Context, id: string) {
  ensure(c.verified && c.email.endsWith("@example.test"));
  const {
    rows: [r],
  } = await c.db.query(
    `select e.*,p.id as profile,p.version,k.version as claim,p.lifecycle from review_grant g join supplier p on p.org=g.org and p.id=g.profile join capability k on k.org=p.org and k.profile=p.id join evidence e on e.org=p.org and e.capability=k.id and g.scope='proof:'||e.id where ${eligible} and e.id=$2 for update of p,e for share of g`,
    [c.uid, id],
  );
  ensure(r);
  return r;
}
export async function examine(c: Context, id: string) {
  const r = await assigned(c, id);
  const bytes = await vault.read(r.fileKey);
  ensure(digest(bytes) === r.digest);
  return bytes;
}
export async function review(c: Context, v: number, a: Record<string, unknown>) {
  const input = decision.parse(a.data);
  const id = z.uuid().parse(a.id);
  const r = await assigned(c, id);
  ensure(r.version === v, 409);
  const next = verdict(
    input.decision,
    r.review,
    r.revision === r.claim &&
      r.observed <= new Date() &&
      r.expires > new Date() &&
      ["ACTIVE_PRIVATE", "PUBLISHED"].includes(r.lifecycle),
  );
  ensure(next, 422);
  if (next.review === "ACCEPTED") await examine(c, id);
  await c.db.query(
    "update evidence set kind=$1,review=$2,method='Synthetic local review' where org=$3 and id=$4",
    [next.state, next.review, r.org, id],
  );
  await c.db.query(
    "insert into supplier_review(org,profile,actor,proof,capability,decision,reason,scope,expires) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [r.org, r.profile, c.uid, id, r.capability, input.decision, input.reason, r.scope, r.expires],
  );
  await bump(
    c,
    r.org,
    r.profile,
    next.review !== "ACCEPTED" && r.lifecycle === "PUBLISHED" ? "ACTIVE_PRIVATE" : null,
    "Evidence " + next.review,
  );
  return true;
}
export async function bump(c: Context, org: string, id: string, life: string | null, kind: string) {
  await c.db.query(
    `update supplier set version=version+1, "updatedAt"=now(),lifecycle=coalesce($3::text,lifecycle),published=case when $3 is null then published end,private=private or $3 is not null,"optIn"="optIn" and $3 is null where org=$1 and id=$2`,
    [org, id, life],
  );
  await event({ ...c, org }, kind, id);
}
import { transition, label } from "../../domain/suppliers/profile";
export async function moderationQueue(c: Context) {
  ensure(c.verified && c.email.endsWith("@example.test"));
  return (
    await c.db.query<{
      id: string;
      name: string;
      lifecycle: string;
      version: number;
      description: string;
      claims: Record<string, string>;
      history: string[];
    }>(
      `select p.id,p.name,p.version,p.lifecycle,p.details->'business'->>'description' description,
(select jsonb_object_agg(k.id,k.process) from capability k where k.org=p.org and k.profile=p.id) claims,
array(select r.decision||' · '||r.scope||' · '||r.reason||' · '||r.created from supplier_review r where r.org=p.org and r.profile=p.id order by created desc limit 30) history
from review_grant g join supplier p on g.org=p.org and g.profile=p.id where ${eligible} and g.scope='moderate'`,
      [c.uid],
    )
  ).rows;
}
export async function moderate(c: Context, v: number, a: Record<string, unknown>) {
  ensure(c.verified && c.email.endsWith("@example.test"));
  const id = z.uuid().parse(a.id);
  const { decision, reason, claim } = z
    .strictObject({
      decision: z.enum(["review", "suspend", "reinstate", "dispute"]),
      reason: label,
      claim: z.union([z.literal(""), z.uuid()]).default(""),
    })
    .parse(a.data);
  const {
    rows: [p],
  } = await c.db.query(
    `select p.* from review_grant g join supplier p on g.org=p.org and g.profile=p.id where ${eligible} and g.scope='moderate' and p.id=$2 for update of p for share of g`,
    [c.uid, id],
  );
  ensure(p);
  ensure(p.version === v, 409);
  ensure(decision !== "dispute" || claim, 422);
  let scope = "Business profile";
  if (claim) {
    const {
      rows: [k],
    } = await c.db.query("select process,version from capability where org=$1 and profile=$2 and id=$3", [
      p.org,
      id,
      claim,
    ]);
    ensure(k);
    scope = k.process + " v" + k.version;
  }
  const life = transition(p.lifecycle, decision === "dispute" ? "suspend" : decision);
  ensure(decision === "review" || life, 422);
  await c.db.query(
    "insert into supplier_review(org,profile,actor,capability,decision,reason,scope) values($1,$2,$3,$4,$5,$6,$7)",
    [p.org, id, c.uid, claim || null, decision, reason, scope],
  );
  await bump(c, p.org, id, life, "Moderation · " + decision);
  return true;
}
