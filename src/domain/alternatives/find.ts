import { generate } from "./generate";
import { assess } from "./evaluate";
import { replay } from "./replay";
import { original, canonical, type Choice } from "./changes";
import { compare, metrics } from "./compare";
import { strategy } from "./strategy";
import { diagnose } from "./diagnose";
import { rank } from "./rank";
import { settings, coverage, engine, type Study } from "./contracts";
import { evidence } from "./supply";
export function find(x: Study, config: unknown, hash: (v: unknown) => string, stop = () => false) {
  const s = settings.parse(config);
  const g = generate(x, s, stop);
  const choices = new Map<string, Choice>();
  const b = original(x);
  const base = replay(assess(x, s, b), x.cases, undefined, stop);
  const gaps = [base.run, ...base.trials].flatMap((r) => (r ? diagnose(r, base.plan.suppliers) : []));
  const source = compare(x, b, base, base);
  const baseline = {
    ...source,
    risk: strategy(base, source, s, stop).risk,
    status: base.status,
    checks: base.checks,
    metrics: metrics(base.run),
  };
  let simulations = 2 + x.cases.length;
  function inspect(a: Choice) {
    const key = hash([engine, x.stamp, canonical(a)]);
    choices.set(key, a);
    const r = replay(assess(x, s, a), x.cases, base.model, stop);
    simulations += 2 + r.trials.filter(Boolean).length;
    const c = compare(x, a, base, r);
    const target = [
      ...new Set(
        gaps
          .filter((g) =>
            g.target.some(
              (k) =>
                s.categories.includes(k) &&
                (c.change.proposals.some((v) => v.kind === k) ||
                  (k === "specification" && !!a.extra) ||
                  (!!c.change.delta.length && ["supplier", "allocation", "coalition"].includes(k))),
            ),
          )
          .map((g) => g.cause),
      ),
    ].slice(0, 8);
    const sources = a.parts.map(({ candidate: o, count }) => ({
      name: o.name,
      task: o.task,
      count,
      kind: o.source ? "Scoped response" : "Published claim",
      ref: hash([o.publication, o.source]),
      state: evidence(o),
      fresh: o.fresh,
      participation: o.participation,
    }));
    const why = r.checks.filter((x) => x.kind !== "soft" && x.outcome !== "pass").map((x) => x.reason);
    return {
      ...c,
      key,
      sources,
      status: r.status,
      ...strategy(r, c, s, stop),
      checks: r.checks,
      why: [...new Set(why)],
      target: target.length ? target : ["Compare fulfillment trade-offs"],
      unchanged: "Confirmed brief, destination, quantity and budget",
    };
  }
  const results: ReturnType<typeof inspect>[] = [];
  let termination = g.termination;
  for (const a of g.choices) {
    if (stop()) {
      termination = "CANCELLED";
      break;
    }
    if (simulations + x.cases.length + 2 > 512) {
      termination = "EXHAUSTED";
      break;
    }
    results.push(inspect(a));
  }
  if (stop()) termination = "CANCELLED";
  if (termination === "CANCELLED") choices.clear();
  const ordered = rank(termination === "CANCELLED" ? [] : results, s.weights);
  const rows = ordered.slice(0, s.limit);
  if (ordered.length > rows.length && termination === "EXHAUSTIVE") termination = "BOUNDED";
  const feasible = ordered.filter((r) => r.status === "FEASIBLE").length;
  const scope = coverage.parse({
    considered: g.considered,
    evaluated: results.length,
    retained: rows.length,
    simulations,
    termination,
  });
  const explanation =
    termination === "CANCELLED"
      ? "Search cancelled. No selection retained."
      : feasible
        ? "Only feasible options are ranked. Compare trade-offs and recheck availability."
        : rows.length
          ? "No feasible alternative in the evaluated set. Review failed checks or request missing evidence."
          : "No distinct option in this scope. Review permitted categories and eligible declarations.";
  return {
    choices,
    report: { engine, baseline, gaps: gaps.slice(0, 32), rows, scope, feasible, explanation },
  };
}
export type Report = ReturnType<typeof find>["report"];
