import { model } from "../simulation/model";
import { execute } from "../simulation/run";
import { metrics } from "../alternatives/compare";
import { exposure } from "./cost";
import type { Commercial } from "./normalize";
import type { Evaluation } from "./evaluate";
export function runsNeeded(a: Evaluation) {
  return a.delta.some((d) => d.operational) ? 3 : 0;
}
export function replay(x: Commercial, a: Evaluation, stop = () => false) {
  if (!runsNeeded(a)) return null;
  const i = x.input,
    start = i.now.slice(0, 10),
    date = (s: string) => Math.round((Date.parse(s) - Date.parse(start)) / 3600000);
  function run(next: boolean, shock = false) {
    const t = next ? a.terms : x.terms,
      c = next ? a.cost : exposure(x);
    const early = t.window ? date(t.window[0]) : null,
      late = t.window ? date(t.window[1]) : null;
    const incomplete = early === null || late === null || early < 0 || early > late || late > 8784;
    const deadline = i.arrivalBy ? date(i.arrivalBy) : null;
    const m = model.parse({
      start: start + "T00:00:00Z",
      zone: "UTC",
      precision: "day",
      sourceSearch: "Quoted whole-order arrival only",
      demand: t.quantity,
      unit: i.unit,
      currency: i.currency,
      deadlineH: deadline !== null && deadline >= 0 && deadline <= 8784 ? deadline : null,
      deadlineOp: i.strictArrival ? "LT" : "LTE",
      ceilingPaise: i.budgetMinor,
      budgetOp: i.budgetOperator,
      tasks: [
        {
          id: "arrival",
          source: "whole",
          stage: "delivery",
          kind: "delivery",
          resource: "order",
          duration: incomplete ? null : early,
          maximum: incomplete ? null : late,
          units: t.quantity,
          unit: i.unit,
        },
      ],
      charges: [{ id: "price", source: "terms", bounds: [c.low ?? 0, c.high], currency: i.currency }],
      issues: next && a.missing.length ? [{ reason: "Unconfirmed scope", check: "UNKNOWN" }] : [],
    });
    const r = execute(m, shock ? { changes: [{ task: "arrival", delay: 24 }] } : {}, {}, stop);
    return { status: r.status, ...metrics(r) };
  }
  return {
    before: run(false),
    after: run(true),
    shock: run(true, true),
    scope:
      "Whole-order arrival window. Internal resources and route dependencies unknown. One-day shock is diagnostic.",
  };
}
