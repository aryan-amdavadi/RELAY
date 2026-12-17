import type { Model } from "./model";
import { outcome, type Result } from "./outcome";
import { overlay } from "./scenario";
export function explain(base: Result, r: Result) {
  const changed = r.trace.flatMap((t) => {
    const prior = base.trace.find((p) => p.id === t.id);
    if (prior && prior.end === t.end && prior.start === t.start && prior.ready === t.ready) return [];
    return [
      {
        id: t.id,
        reason: t.reason,
        causes: t.causes,
        shift: prior?.end != null && t.end !== null ? t.end - prior.end : null,
      },
    ];
  });
  return {
    changed,
    first: changed.find((t) => r.critical.includes(t.id))?.id ?? null,
    switched: r.critical.join() !== base.critical.join(),
    arrivalDelta: r.arrivalH !== null && base.arrivalH !== null ? r.arrivalH - base.arrivalH : null,
  };
}
export function sensitivity(m: Model, id: string, cap = 72, cancel = () => false) {
  const task = m.tasks.find((t) => t.id === id);
  if (!task || !Number.isInteger(cap) || cap < 0 || cap > 168) throw Error("Invalid range");
  const r = outcome(m);
  const freight = r.headroom === null ? null : r.headroom - (m.budgetOp === "LT" ? 1 : 0);
  const row = r.trace.find((t) => t.id === id)!;
  const children = r.trace.filter((t) => t.after.includes(id));
  const float =
    row.end === null || !children.length || children.some((t) => t.ready === null)
      ? null
      : Math.min(...children.map((t) => t.ready!)) - row.end;
  const step = m.precision === "day" ? 24 : 1;
  const samples = [];
  for (let delay = 0; delay <= cap; delay += step) {
    if (cancel()) throw Error("Cancelled");
    const x = outcome(overlay(m, { changes: [{ task: id, delay }] }));
    samples.push({ delay, arrivalH: x.arrivalH, time: x.time });
  }
  return {
    freight,
    float,
    step,
    cap,
    samples,
    lastPassing: samples.filter((s) => s.time === "PASS").at(-1)?.delay ?? null,
    firstImpact: samples.find((s) => s.arrivalH !== r.arrivalH)?.delay ?? null,
  };
}
