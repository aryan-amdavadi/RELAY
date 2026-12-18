import { evaluate } from "../coalition/search";
import { project } from "../simulation/projection";
import type { Study, Settings } from "./contracts";
import type { Choice } from "./changes";
import { rules, verdict } from "./constraints";
import { technical } from "./process";
import { adjust } from "./logistics";
export function assess(x: Study, s: Settings, a: Choice) {
  const plan = evaluate(x.graph, a.parts, x.scope, x.asOf);
  if (a.edits.some((e) => e.proposal.duration !== undefined)) {
    // Only timing changes are recomputed. Preserve every other original blocker.
    plan.issues = plan.issues.filter(
      (i) =>
        !["Arrival too late", "Arrival window unresolved", "No declared calendar slot"].includes(
          i.reason,
        ),
    );
  }
  const model = project({
    ...x,
    parts: a.parts,
    plan,
    search: { complete: false, termination: "Selected alternative" },
  });
  const checks = rules(a.parts, plan.issues, s);
  for (const e of a.edits) {
    const p = a.parts.find((r) => r.candidate.id === e.id)!;
    const v = e.proposal;
    const alias = "lot" + (plan.assignments.findIndex((z) => z.id === e.id) + 1);
    const transport = v.kind === "transport";
    if (transport || v.kind === "schedule") {
      if (
        v.process !== p.candidate.process ||
        v.from !== p.candidate.task ||
        (transport && p.candidate.task !== x.graph.final) ||
        (!transport && v.departures)
      ) {
        checks.push({ kind: "hard", outcome: "fail", reason: "Proposal outside task scope" });
        continue;
      }
      if (v.approval)
        checks.push({ kind: "conditional", outcome: "approval", reason: "Review logistics change" });
      if (Object.values(v.attributes).includes(false))
        checks.push({ kind: "hard", outcome: "fail", reason: "Logistics requirement incompatible" });
      if (v.attributes.quality !== true || p.count !== p.candidate.quantity)
        checks.push({
          kind: "unknown",
          outcome: "unknown",
          reason: "Confirm route, quantity and quality",
        });
    } else {
      checks.push(...technical(p, v, x.day));
      if (v.departures) {
        checks.push({ kind: "hard", outcome: "fail", reason: "Unexpected departure" });
        continue;
      }
    }
    checks.push(...adjust(model, transport ? "delivery-" + alias : alias, v, x.day));
  }
  if (a.extra)
    checks.push({
      kind: "conditional",
      outcome: "approval",
      reason: "Review revised delivery window separately",
    });
  return { plan, model, checks, status: verdict(checks) };
}
