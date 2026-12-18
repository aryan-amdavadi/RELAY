import type { Part } from "../coalition/model";
import { compatibility, type Variant } from "./substitution";
import type { Rule } from "./constraints";
export function technical(p: Part, v: Variant, day: string, verified = false): Rule[] {
  const o = p.candidate;
  const checks = compatibility(
    v,
    v.kind === "process" ? o.process : v.kind === "component" ? o.product : o.spec,
    o.process,
    day,
    verified,
  );
  if (
    o.terms.setup === null ||
    v.duration === undefined ||
    v.extra === null ||
    !o.fresh ||
    p.count !== o.quantity
  )
    checks.push({
      kind: "unknown",
      outcome: "unknown",
      reason: "Confirm setup, quantity, processing time and incremental price",
    });
  return checks;
}
