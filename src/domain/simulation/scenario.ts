import { model, scenario, canonical, type Model } from "./model";
import { outcome } from "./outcome";
import { union } from "./calendar";
export function overlay(raw: Model, data: unknown) {
  const m = model.parse(raw),
    s = scenario.parse(data);
  canonical(m, s);
  for (const v of s.changes) {
    const t = m.tasks.find((t) => t.id === v.task);
    if (!t) throw Error("Unsupported change");
    if (v.delay) t.release += v.delay;
    if (v.assume !== undefined) {
      if (t.duration !== null || !["transfer", "delivery"].includes(t.kind))
        throw Error("Unsupported assumption");
      t.duration = t.maximum = v.assume;
      m.issues.push({ check: "UNKNOWN", reason: t.id + " transit is hypothetical" });
    }
    if (t.duration !== null) t.duration += v.extra;
    if (t.maximum != null) t.maximum += v.extra;
    if (v.pickup) {
      if (!["transfer", "delivery"].includes(t.kind) || t.departures || t.pickup)
        throw Error("Pickup policy already fixed or inapplicable");
      t.pickup = v.pickup;
    }
    if (v.outage) {
      const target = v.target;
      if (target !== "task" && !t[target]) throw Error("Unknown shared scope");
      for (const row of m.tasks)
        if (target === "task" ? row === t : row[target] === t[target])
          row.closed = union([...row.closed, v.outage]);
    }
  }
  if (s.reject) {
    const deliveries = m.tasks
      .filter((t) => t.kind === "delivery")
      .sort((a, b) => a.id.localeCompare(b.id));
    let n = s.reject;
    for (const t of deliveries) {
      const lost = Math.min(t.units - t.reject, n);
      t.reject += lost;
      n -= lost;
    }
    if (n) throw Error("Rejects exceed shipment");
  }
  m.charges.push({
    id: "adjustment",
    source: "hypothesis",
    bounds: s.added,
    currency: m.currency,
    included: false,
    advance: null,
    refundable: null,
  });
  return model.parse(m);
}
export function replay(m: Model, data: unknown = {}) {
  const s = scenario.parse(data),
    changed = overlay(m, s),
    baseline = outcome(m),
    result = outcome(changed);
  return { baseline, result, assumptions: s };
}
