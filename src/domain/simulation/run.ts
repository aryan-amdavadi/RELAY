import { z } from "zod";
import { controls, type Model, scenario, model } from "./model";
import { outcome } from "./outcome";
import { overlay } from "./scenario";
import { aggregate, type Member } from "./batch";
export type Cancel = () => boolean;
export function execute(m: Model, data: unknown = {}, limits: unknown = {}, stop: Cancel = () => false) {
  if (stop()) return { status: "CANCELLED" } as const;
  try {
    const c = controls.parse(limits),
      s = scenario.parse(data),
      plan = overlay(m, s);
    if (plan.tasks.length * 2 > c.eventLimit)
      return { status: "INCOMPLETE", reason: "event limit" } as const;
    const r = outcome(plan);
    if (stop()) return { status: "CANCELLED" } as const;
    const events = r.trace.reduce((n, t) => n + 2 + 2 * Math.max(0, t.segments.length - 1), 0);
    if (events > c.eventLimit) return { status: "INCOMPLETE", reason: "event limit" } as const;
    if (
      r.trace.some(
        (t) =>
          (t.end !== null && t.end > c.until) ||
          t.reason === "No working window" ||
          t.reason === "No departure",
      )
    )
      return { status: "INCOMPLETE", reason: "horizon or no progress" } as const;
    return {
      ...r,
      events,
      trace: r.trace.slice(0, c.traceLimit),
      truncated: r.trace.length > c.traceLimit,
      assumptions: s,
    };
  } catch {
    return { status: "INVALID" } as const;
  }
}
export function batch(m: Model, raw: unknown, stop: Cancel = () => false) {
  const cases = z.array(scenario).min(1).max(1000).parse(raw),
    members: Member[] = [];
  const source = model.parse(m);
  let interrupted = false;
  for (const s of cases) {
    if (interrupted || stop()) {
      interrupted = true;
      members.push({ weight: s.weight, result: null });
      continue;
    }
    const r = execute(source, s, { traceLimit: 0 }, stop);
    if (r.status === "CANCELLED") interrupted = true;
    if ("time" in r) {
      const { status, time, budget, short, arrivalH, completionH } = r;
      members.push({ weight: s.weight, result: { status, time, budget, short, arrivalH, completionH } });
    } else members.push({ weight: s.weight, result: null });
  }
  return aggregate(members);
}
