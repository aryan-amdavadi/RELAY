import type { Evaluation, compare } from "./compare";
import type { Settings } from "./contracts";
import { execute } from "../simulation/run";
import type { Vector } from "./rank";
export function strategy(r: Evaluation, c: ReturnType<typeof compare>, s: Settings, stop = () => false) {
  const suppliers = new Map<string, number>();
  for (const p of r.plan.assignments)
    suppliers.set(p.supplier, (suppliers.get(p.supplier) ?? 0) + p.count);
  const share = Math.max(...suppliers.values()) / r.plan.assignments.reduce((n, p) => n + p.count, 0);
  const fragile = r.plan.pools.filter((p) => p.used >= p.capacity).length;
  const known = r.plan.assignments.flatMap((p) => (p.resource ? [p.resource] : []));
  const common = known.length - new Set(known).size;
  const first = r.model.tasks.find((t) => !t.after.length);
  const shock = first
    ? execute(r.model, { changes: [{ task: first.id, delay: 24 }] }, { traceLimit: 0 }, stop)
    : null;
  const risk = {
    concentration: share,
    shared: common,
    missing: r.plan.assignments.length - known.length,
    saturated: fragile,
    narrow: c.after?.slack == null ? null : c.after.slack <= 24,
    oneDay: shock?.status ?? "UNKNOWN",
  };
  const d = c.difference;
  const burden =
    d.participants +
    d.added +
    d.removed +
    Math.max(0, d.coordination) +
    c.change.delta.length +
    c.change.proposals.length +
    Number(!!c.change.extension) +
    r.checks.filter((x) => x.outcome === "approval").length +
    d.moved / r.model.demand;
  const dimensions: Vector | null =
    r.status === "FEASIBLE" && c.after && c.after.cost[1] != null && c.after.arrival[1] != null
      ? {
          cost: c.after.cost[1],
          delivery: c.after.arrival[1],
          change: burden,
          exposure: share + fragile + common + Number(risk.narrow === true),
          suppliers: r.plan.suppliers,
          transfers: r.plan.handoffs,
          robustness: shock?.status === "WITHIN_MODEL" ? 0 : 1,
          preferred: s.preferred && !suppliers.has(s.preferred) ? 1 : 0,
        }
      : null;
  return { risk, burden, dimensions };
}
