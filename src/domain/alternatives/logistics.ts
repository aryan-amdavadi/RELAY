import type { Variant } from "./substitution";
import type { Model } from "../simulation/model";
import type { Rule } from "./constraints";
export function adjust(m: Model, id: string, v: Variant, day: string): Rule[] {
  const t = m.tasks.find((t) => t.id === id);
  if (!t) throw Error("Missing task");
  const rules: Rule[] = [];
  if (v.duration === undefined || v.validThrough < day || v.extra === null || v.restriction)
    rules.push({
      kind: "unknown",
      outcome: "unknown",
      reason: "Check scope, validity, time and charge",
    });
  if (v.duration !== undefined) t.duration = t.maximum = v.duration * 24;
  if (v.departures) {
    if (t.kind !== "delivery" && t.kind !== "transfer") throw Error("Unsupported departure");
    t.pickup = null;
    t.departures = v.departures;
  }
  m.charges.push({
    id: "option" + id,
    source: "proposal",
    bounds: [v.extra ?? 0, v.extra],
    currency: m.currency,
    advance: null,
    refundable: null,
    included: false,
  });
  return rules;
}
