import { policy, type Vector } from "./contracts";
import { normalize } from "./normalize";
import type { Offer } from "../pricing/contracts";
import { fallback } from "./fallback";
import { limits } from "./limits";
import { leverage } from "./leverage";
import { prices } from "./prices";
import { zone } from "./zone";
import { search, type Hash } from "./search";
import { evaluate } from "./evaluate";
import { exposure } from "./cost";
import { runsNeeded, replay } from "./replay";
import { rank } from "./rank";
import { equivalent } from "./meso";
import type { Entry } from "./rounds";
import type { Report } from "../alternatives/find";
import { trajectory, advise } from "./trajectory";
export type Study = {
  input: Offer;
  others: Offer[];
  stamp: string;
  entries: Entry[];
  finder?: Report;
  previous?: Offer | null;
  capacity?: number;
};
export function negotiate(s: Study, raw: unknown, hash: Hash, stop = () => false) {
  if (s.others.length > 1000 || s.entries.length > 100) throw Error("Study limit");
  const p = policy.parse(raw),
    x = normalize(s.input),
    others = s.others.map(normalize);
  const batna = fallback(x, p, others, s.finder),
    limitsNow = limits(x, p),
    history = trajectory(x, p, s.entries, s.capacity);
  const menu = search(x, p, s.stamp, hash, stop);
  let simulations = 0,
    termination = menu.termination;
  const evaluated = [];
  for (const item of menu.items) {
    if (stop()) {
      termination = "CANCELLED";
      break;
    }
    const a = evaluate(x, p, item.change, history.spent, s.capacity);
    if (simulations + runsNeeded(a) > p.simulations) {
      termination = "EXHAUSTED";
      break;
    }
    simulations += runsNeeded(a);
    const oversized = Math.max(a.terms.quantity, x.terms.quantity) > 1000000 && !!runsNeeded(a);
    const simulation = oversized ? null : replay(x, a, stop);
    if (oversized) {
      a.missing.push("Beyond simulation quantity limit");
      if (a.status === "FEASIBLE") a.status = "INSUFFICIENT";
      simulations -= runsNeeded(a);
    }
    if (simulation?.after.status === "CONFLICT") {
      a.fail.push("Operational conflict");
      a.status = "INFEASIBLE";
    } else if (simulation && simulation.after.status !== "WITHIN_MODEL") {
      a.missing.push("Unresolved replay");
      if (a.status === "FEASIBLE") a.status = "CONDITIONAL";
    }
    if (history.last?.reply.guidance === "Stop") {
      a.fail.push("Reported rejection, expiry or withdrawal");
      a.status = "INFEASIBLE";
    }
    if (history.closed || history.rounds >= p.rounds) {
      a.fail.push("Closed or round limit");
      a.status = "INFEASIBLE";
    }
    const dimensions: Record<keyof Vector, number | null> = {
      cost: a.cost.total,
      cash: a.cost.before,
      timing: a.cost.days == null ? null : -a.cost.days,
      delivery: a.terms.window ? Date.parse(a.terms.window[1]) / 86400000 : null,
      risk: simulation ? Number(simulation.shock.status !== "WITHIN_MODEL") : null,
      burden: a.plan.steps.length,
      change: a.delta.length,
    };
    const reasons = [...a.fail, ...a.missing, ...(a.plan.approval ? ["Buyer approval required"] : [])];
    evaluated.push({
      ...item,
      ...a,
      dimensions,
      simulation,
      reasons: reasons.length ? reasons : ["Within modeled boundaries. Supplier confirmation required."],
    });
  }
  if (stop()) termination = "CANCELLED";
  const ordered = rank(termination === "CANCELLED" ? [] : evaluated, p.weights);
  if (termination === "EXHAUSTIVE" && ordered.length > p.limit) termination = "BOUNDED";
  const rows = ordered.slice(0, p.limit),
    feasible = ordered.filter((r) => r.status === "FEASIBLE").length;
  const prior = s.previous ? normalize(s.previous) : null;
  return {
    engine: p.engine,
    baseline: {
      terms: x.terms,
      cost: exposure(x),
      unknown: x.unknown,
      contradictions: x.contradictions,
      validity: x.validity,
      eligible: x.d.eligible,
      prior: prior ? { cost: exposure(prior), validity: prior.validity } : null,
    },
    limits: limitsNow,
    plan: s.finder
      ? {
          status: s.finder.baseline.status,
          after: s.finder.baseline.after,
          stress: s.finder.baseline.stress,
          gaps: s.finder.gaps,
          scope: s.finder.scope,
        }
      : null,
    batna,
    history,
    prices: prices(x, others),
    zone: zone(
      limitsNow.max,
      p.floor === undefined ? undefined : { basis: "hypothetical", amount: p.floor },
    ),
    leverage: leverage(x, p, batna),
    rows,
    packages: equivalent(rows, p.tolerance),
    scope: {
      termination,
      simulations,
      considered: menu.considered,
      evaluated: evaluated.length,
      retained: rows.length,
      feasible,
    },
    advice:
      termination === "CANCELLED"
        ? "Cancelled"
        : advise(
            x,
            p,
            batna,
            history,
            feasible,
            ordered.some((r) => r.status === "APPROVAL"),
          ),
    provenance: {
      stamp: s.stamp,
      quote: "Supplier declaration",
      preferences: "Private buyer input",
      changes: "Unaccepted proposals",
      comparison: "Derived estimate",
      availability: "No capacity reserved",
    },
  };
}
export type Analysis = ReturnType<typeof negotiate>;
