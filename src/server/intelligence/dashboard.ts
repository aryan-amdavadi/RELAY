import "server-only";
import { manager } from "../../domain/workspaces/policy";
import { policy } from "./policy";
import { runtime } from "./runtime";
import type { Context } from "../services/access";
export async function dashboard(c: Context) {
  const p = await policy(c),
    manage = manager(c.role),
    config = runtime();
  const { rows } = await c.db.query<{
    task: string;
    provider: string;
    model: string;
    requests: number;
    success: number;
    failed: number;
    pending: number;
    tokens: string | null;
    estimate: string | null;
    held: string;
    median: number | null;
    today: string;
    month: string;
  }>(
    `select task,provider,model,count(*)::int requests,count(*) filter(where status in ('SUCCESS','UNKNOWN_COST'))::int success,count(*) filter(where status not in ('SUCCESS','UNKNOWN_COST','RESERVED'))::int failed,count(*) filter(where status='RESERVED')::int pending,
 sum(input::bigint+output) tokens,sum(estimate) estimate,coalesce(sum(reserved) filter(where estimate is null),0) held,percentile_disc(0.5) within group(order by latency) median,
 coalesce(sum(coalesce(estimate,reserved)) filter(where created>=date_trunc('day',now(),'UTC')),0) today,
 sum(coalesce(estimate,reserved)) as "month" from ai_usage where org=$1 and ($2::boolean or actor=$3) and created>=date_trunc('month',now(),'UTC') group by task,provider,model order by task,provider,model`,
    [c.org, manage, c.uid],
  );
  const left = (limit: number, key: "today" | "month") =>
    String(rows.reduce((sum, r) => sum - BigInt(r[key]), BigInt(limit)));
  return {
    p,
    manage,
    model: config?.prices.model,
    rows,
    day: left(manage ? p.settings.daily : p.settings.userDaily, "today"),
    month: manage ? left(p.settings.monthly, "month") : null,
  };
}
