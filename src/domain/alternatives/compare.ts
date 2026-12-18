import { compare as testLimit } from "../simulation/outcome";
import type { replay } from "./replay";
import type { Run } from "./diagnose";
import type { Choice } from "./changes";
import type { Study } from "./contracts";
import { changed } from "./changes";
import { extension } from "./approval";
export type Evaluation = ReturnType<typeof replay>;
export function metrics(r: Run | null) {
  if (!r || !("trace" in r)) return null;
  return {
    arrival: r.arrivalRange,
    completion: r.completionH,
    usable: r.usable,
    cost: r.costBoundsPaise,
    slack: r.slackH,
    time: r.time,
    budget: r.budget,
    short: r.short,
    waits: r.trace.filter((t) => t.reason === "Resource queue").length,
    issues: r.issues.length,
    pickups: r.trace.filter((t) => t.reason === "Missed pickup").length,
    path: r.critical,
  };
}
export function compare(x: Study, a: Choice, b: Evaluation, r: Evaluation) {
  const change = changed(x, a),
    before = metrics(b.run),
    after = metrics(r.run);
  const sub = (a?: number | null, b?: number | null) => (a == null || b == null ? null : a - b);
  const edge = (p: Evaluation) => p.plan.edges.map((e) => e.key);
  const added = edge(r).filter((e) => !edge(b).includes(e)).length,
    removed = edge(b).filter((e) => !edge(r).includes(e)).length;
  const suppliers = (p: Evaluation) => new Set(p.plan.assignments.map((a) => a.supplier));
  const participants =
    [...suppliers(r)].filter((id) => !suppliers(b).has(id)).length +
    [...suppliers(b)].filter((id) => !suppliers(r).has(id)).length;
  function routes(p: Evaluation, other: Evaluation) {
    const describe = (id: string) => {
      const a = p.plan.assignments.find((t) => t.id === id)!;
      return a.task + " · " + a.name;
    };
    return p.plan.edges
      .filter((e) => !edge(other).includes(e.key))
      .map((e) => ({ from: describe(e.from), to: describe(e.to), remote: e.remote }));
  }
  const difference = {
    low: sub(after?.cost[0], before?.cost[0]),
    high: sub(after?.cost[1], before?.cost[1]),
    hours: sub(after?.completion, before?.completion),
    units: sub(after?.usable, before?.usable),
    waits: sub(after?.waits, before?.waits),
    issues: sub(after?.issues, before?.issues),
    added,
    removed,
    participants,
    moved: change.delta.reduce((n, d) => n + d.moved, 0),
    coordination: r.plan.suppliers - b.plan.suppliers,
  };
  return {
    change,
    window: extension(x.graph.deadline, a.extra),
    proposedTiming:
      a.extra && x.graph.deadline != null && after?.arrival[0] != null
        ? testLimit(
            [after.arrival[0], after.arrival[1]],
            (x.graph.deadline + a.extra) * 24,
            r.model.deadlineOp,
          )
        : "UNKNOWN",
    difference,
    dependencies: { added: routes(r, b), removed: routes(b, r) },
    after,
    suppliers: r.plan.suppliers,
    transfers: r.plan.handoffs,
    stress: r.trials.map((v, i) => ({
      name: x.cases[i].name,
      status: v?.status ?? "UNMAPPED",
      metrics: metrics(v),
    })),
  };
}
