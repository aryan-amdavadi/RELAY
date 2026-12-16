import "server-only";
import type { Context } from "../services/access";
import type { Result } from "./gateway";
import { policy } from "./policy";
import { fits, cost, type Pricing } from "./cost";
import type { Task } from "../../domain/intelligence/contracts";
export async function reserve(c: Context, p: Pricing, task: Task, reason: string) {
  const { settings: s, permitted, version } = await policy(c);
  const amount = cost(p);
  if (
    !permitted ||
    !s.tasks.includes(task) ||
    task === "GENERATE_EMBEDDINGS" ||
    amount > BigInt(Math.min(s.request, p.request))
  )
    return null;
  await c.db.query("select pg_advisory_xact_lock(1050505)");
  const {
    rows: [r],
  } = await c.db.query(
    `with usage as (select org,actor,created>=date_trunc('day',now(),'UTC') as today,coalesce(estimate,reserved) as amount from ai_usage where created>=date_trunc('month',now(),'UTC'))
 select coalesce(sum(amount),0) gm,coalesce(sum(amount) filter(where today),0) gd,
 coalesce(sum(amount) filter(where org=$1),0) wm,coalesce(sum(amount) filter(where org=$1 and today),0) wd,
 coalesce(sum(amount) filter(where actor=$2 and today),0) ud,
 coalesce(sum(amount) filter(where org=$1 and actor=$2 and today),0) wu,
 count(*) filter(where actor=$2 and today) n from usage`,
    [c.org, c.uid],
  );
  if (
    r.n >= 100 ||
    !fits(r.gm, amount, p.monthly) ||
    !fits(r.gd, amount, p.daily) ||
    !fits(r.wm, amount, s.monthly) ||
    !fits(r.wd, amount, s.daily) ||
    !fits(r.ud, amount, p.user) ||
    !fits(r.wu, amount, s.userDaily)
  )
    return null;
  const {
    rows: [row],
  } = await c.db.query(
    `insert into ai_usage(org,actor,task,provider,model,pricing,policy,reason,status,reserved) values($1,$2,$3,'OpenAI',$4,$5,$6,$7,'RESERVED',$8) returning id`,
    [c.org, c.uid, task, p.model, p.pricing, version, reason, amount],
  );
  return row.id as string;
}
export async function reconcileUsage(c: Context, id: string, p: Pricing, r: Result) {
  const known = r.ok && r.input !== undefined && r.output !== undefined && r.input > 0 && r.output > 0;
  const estimate = known ? cost(p, r.input, r.output) : null;
  const status = r.ok ? (known ? "SUCCESS" : "UNKNOWN_COST") : r.error;
  const result = await c.db.query(
    `update ai_usage set status=$4,estimate=$5,input=$6,output=$7,latency=$8,request=$9 where org=$1 and actor=$2 and id=$3 and status='RESERVED' and pricing=$10 and model=$11`,
    [
      c.org,
      c.uid,
      id,
      status,
      estimate,
      r.ok ? r.input : null,
      r.ok ? r.output : null,
      r.latency,
      r.ok ? r.requestId : null,
      p.pricing,
      p.model,
    ],
  );
  if (!result.rowCount) throw Error("Reservation unavailable");
}
