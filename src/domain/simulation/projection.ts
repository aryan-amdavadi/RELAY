import { model, type Task } from "./model";
import type { Graph, Part } from "../coalition/model";
import type { Plan } from "../coalition/search";
import { required } from "../coalition/model";
import { topology } from "../coalition/graph";
type Projection = {
  graph: Graph;
  parts: Part[];
  plan: Plan;
  zone: string;
  day: string;
  search: { complete: boolean; termination: string };
};
const duration = (r: [number, number] | null) => ({
  duration: r ? r[0] * 24 : null,
  maximum: r ? r[1] * 24 : null,
});
export function project({ graph: g, parts, plan, day, zone, search }: Projection) {
  const offset = (
    { "Asia/Kolkata": "+05:30", UTC: "Z", "Asia/Dubai": "+04:00" } as Record<string, string>
  )[zone];
  if (!offset) throw Error("Unsupported planning zone");
  const tasks: Partial<Task>[] = [],
    { order } = topology(g);
  const ids = plan.assignments.map((a) => a.id);
  const alias = (id: string) => "lot" + (ids.indexOf(id) + 1);
  const names = new Map<string, string>();
  function token(s: string | null, prefix: string) {
    if (!s) return null;
    const key = prefix + s;
    if (!names.has(key)) names.set(key, prefix + (names.size + 1));
    return names.get(key)!;
  }
  for (const [rank, t] of order.entries()) {
    for (const a of plan.assignments.filter((a) => a.task === t.id)) {
      const id = alias(a.id),
        o = parts.find((p) => p.candidate.id === a.id)!.candidate,
        v = o.terms;
      const after: string[] = [],
        inputs: Task["inputs"] = [];
      for (const e of plan.edges.filter((e) => e.to === a.id)) {
        const key = alias(e.from) + "-" + id;
        after.push(key);
        // Intersect cumulative component demand with stock in each predecessor lot.
        const previous = plan.assignments.find((p) => p.id === e.from)!;
        const port = t.inputs.find((i) => i.from === previous.task)!;
        const sum = (task: string, until: string) => {
          let n = 0;
          for (const p of plan.assignments) {
            if (p.id === until) break;
            if (p.task === task) n += p.count;
          }
          return n;
        };
        const before = sum(t.id, a.id);
        const demand = (n: number) => (n ? required(n, port.ratio, t.yieldBps) : 0);
        const offset = order.slice(0, rank).reduce((n, x) => {
          const other = x.inputs.find((i) => i.from === port.from);
          return n + (other ? required(sum(x.id, ""), other.ratio, x.yieldBps) : 0);
        }, 0);
        const stock = sum(port.from, e.from);
        const share = Math.max(
          0,
          Math.min(stock + previous.count, offset + demand(before + a.count)) -
            Math.max(stock, offset + demand(before)),
        );
        if (share) inputs.push({ from: key, count: share, component: port.from, ratio: port.ratio });
        // The reviewed join still waits for every inbound route, even zero-share lots.
        tasks.push({
          id: key,
          stage: "handoff",
          kind: share ? "transfer" : "milestone",
          unit: port.unit,
          source: key,
          rank: rank * 3,
          after: [alias(e.from)],
          units: share || 1,
          inputs: share ? [{ from: alias(e.from), count: share }] : [],
          resource: key,
          ...duration(e.days),
          acceptance:
            !e.remote || (v.accepts && e.details?.route)
              ? "PASS"
              : v.accepts === false || e.details?.route === false
                ? "FAIL"
                : "UNKNOWN",
        });
      }
      tasks.push({
        id,
        stage: t.id,
        rank: rank * 3 + 1,
        source: id,
        kind: t.process === "Inspect" ? "inspection" : t.process === "Assemble" ? "assembly" : "work",
        after,
        inputs,
        units: a.count,
        unit: t.unit,
        yieldBps: t.yieldBps,
        resource: token(v.resource, "machine"),
        facility: token(v.facility, "site"),
        ...duration(v.setup === null || !v.capacity || !o.fresh ? null : v.duration),
        setup: (v.setup ?? 0) * 24,
        windows: (v.calendar ?? []).map((n) => [n * 24, (n + 1) * 24]),
      });
      if (t.id === g.final)
        tasks.push({
          id: "delivery-" + id,
          stage: "delivery",
          rank: rank * 3 + 2,
          source: id,
          kind: "delivery",
          unit: t.unit,
          units: a.count,
          after: [id],
          resource: "delivery-" + id,
          ...duration(v.arrival),
        });
    }
  }
  return model.parse({
    tasks,
    start: day + "T00:00:00" + offset,
    zone,
    precision: "day",
    demand: g.quantity,
    unit: g.unit,
    singleArrival: g.singleArrival,
    deadlineH: g.deadline === null ? null : g.deadline * 24,
    deadlineOp: g.strict ? "LT" : "LTE",
    currency: g.currency,
    ceilingPaise: g.budget,
    budgetOp: g.operator,
    sourceSearch: search.complete ? "EXHAUSTIVE" : search.termination,
    issues: plan.issues.map((i) => ({
      reason: i.reason,
      check: i.kind === "conflict" ? "FAIL" : "UNKNOWN",
    })),
    charges: plan.cost.trace.map((r, i) => ({
      id: "line" + i,
      source: ids.includes(r.label) ? alias(r.label) : i === 0 ? "coordination" : "transfer" + i,
      currency: g.currency,
      bounds: [r.low ?? 0, r.high],
      advance: r.detail?.cash.advance,
      refundable: r.detail?.cash.refundable,
    })),
  });
}
