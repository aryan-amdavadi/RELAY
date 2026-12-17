import { z } from "zod";
import {
  graph,
  option,
  unique,
  problem,
  type Part,
  type Option,
  type Graph,
  type Fee,
  type Issue,
} from "./model";
import { allocate, conservation, lots } from "./allocate";
import { included, compatibility } from "./candidates";
import { topology } from "./graph";
import { links } from "./edges";
import { resources } from "./resources";
import { costs } from "./cost";
import { timeline } from "./time";
export function evaluate(g: Graph, parts: Part[], scope: string, now: string, fees: Fee[] = []) {
  const { order, need } = topology(g);
  unique(parts.map((p) => p.candidate.id));
  if (parts.some((p) => p.candidate.scope !== scope || !need.has(p.candidate.task)))
    throw Error("Outside scope");
  const issues: Issue[] = g.coverage
    .filter((c) => c.required && !c.task)
    .map((c) => problem(c.ref, "Unsupported " + c.field));
  for (const t of order) {
    const group = parts.filter((p) => p.candidate.task === t.id);
    issues.push(...conservation(t, need.get(t.id)!, group));
    for (const p of group) issues.push(...compatibility(t, p, group.length > 1));
  }
  const movement = links(g, parts),
    capacity = resources(parts),
    cost = costs(g, parts, movement.edges, now, fees),
    schedule = timeline(g, parts, movement.edges);
  issues.push(...movement.issues, ...capacity.issues, ...cost.issues, ...schedule.issues);
  const assignments = parts
    .map(({ candidate: o, count }) => ({
      task: o.task,
      id: o.id,
      count,
      supplier: o.supplier,
      name: o.name,
      source: o.source,
      publication: o.publication,
      facility: o.terms.facility,
      resource: o.terms.resource,
      participation: o.participation,
      expires: o.quote?.terms?.end ?? o.quote?.validUntil ?? null,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const key = JSON.stringify(assignments.map((a) => [a.id, a.count]));
  return {
    key,
    assignments,
    issues,
    status: issues.some((i) => i.kind === "conflict")
      ? "conflict"
      : issues.length
        ? "unresolved"
        : "eligible",
    cost,
    schedule,
    edges: movement.edges,
    pools: capacity.pools,
    suppliers: new Set(parts.map((p) => p.candidate.supplier)).size,
    handoffs: movement.edges.filter((e) => e.remote).length,
  };
}
export type Plan = ReturnType<typeof evaluate>;
export const limits = z.strictObject({
  states: z.int().min(1).max(10000).default(2500),
  plans: z.int().min(1).max(512).default(128),
  ms: z.int().min(1).max(1500).default(600),
  perTask: z.int().min(1).max(100).default(30),
});
export function search(
  raw: Graph,
  pool: Option[],
  scope: string,
  now: string,
  config: unknown = {},
  tick = () => performance.now(),
  cancelled = () => false,
) {
  const start = tick(),
    cap = limits.parse(config),
    g = graph.parse(raw),
    { order, need } = topology(g);
  if (pool.length > 1000) throw Error("Candidate limit");
  const options = pool
    .filter(included)
    .map((o) => option.parse(o))
    .sort(
      (a, b) =>
        Number(b.participation === "declared" && b.fresh) -
          Number(a.participation === "declared" && a.fresh) || a.id.localeCompare(b.id),
    );
  unique(options.map((o) => o.id));
  if (options.some((o) => o.scope !== scope)) throw Error("Private evidence outside scope");
  let clipped = false,
    states = 0,
    pruned = 0,
    reason = "";
  const groups = order.map((t) => {
    const list = options.filter((o) => o.task === t.id);
    if (list.length > cap.perTask) clipped = true;
    return list.slice(0, cap.perTask);
  });
  const results: Plan[] = [];
  function stop() {
    if (cancelled()) reason = "cancelled";
    else if (tick() - start >= cap.ms) reason = "time limit";
    else if (states >= cap.states) reason = "state limit";
    else if (results.length >= cap.plans) reason = "plan limit";
    return !!reason;
  }
  // Try an intact single-source option before splits consume the branch budget.
  const baselines = new Set<string>();
  const identity = (parts: Part[]) => JSON.stringify(parts.map((p) => p.candidate.id));
  if (order.length > 1) {
    for (const supplier of new Set(groups[0].map((o) => o.supplier))) {
      if (stop()) break;
      const whole: Part[] = [];
      for (const [i, t] of order.entries()) {
        const count = need.get(t.id)!;
        const candidate = groups[i].find((o) => o.supplier === supplier && lots(o, count));
        if (!candidate) break;
        whole.push({ candidate, count });
      }
      if (whole.length === order.length) {
        states++;
        baselines.add(identity(whole));
        results.push(evaluate(g, whole, scope, now));
      }
    }
  }
  function visit(i: number, parts: Part[]) {
    const task = order[i];
    for (const next of allocate(task, need.get(task.id)!, groups[i])) {
      if (stop()) return;
      states++;
      if (!next) {
        pruned++;
        continue;
      }
      const choice = parts.concat(next);
      if (i + 1 === order.length) {
        if (!baselines.has(identity(choice))) results.push(evaluate(g, choice, scope, now));
      } else visit(i + 1, choice);
      if (reason) return;
    }
  }
  if (!reason) visit(0, []);
  if (!reason && clipped) reason = "candidate limit";
  return {
    results,
    coverage: {
      considered: options.length,
      states,
      pruned,
      evaluated: results.length,
      elapsedMs: Math.ceil(tick() - start),
      limits: cap,
      complete: !reason,
      termination: reason || "exhausted",
      optimality: reason ? "Best known only" : "Exhaustive within reviewed model",
    },
  };
}
