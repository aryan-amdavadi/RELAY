import { check, type Buyer, type Option, type Check, type Verdict } from "./contracts";
import { normalize } from "../capabilities/taxonomy";
export const same = (a: string, b: string) => normalize(a) === normalize(b);
export function product(b: Buyer, o: Option) {
  const yes = o.product && same(o.product, b.product);
  const no = o.productSupport === "NO" || o.excluded.some((x) => same(x, b.product));
  return check(
    "product",
    b.product,
    o.product ?? "Unknown",
    no ? "FAIL" : yes && o.productSupport === "YES" ? "PASS" : "UNKNOWN",
    no ? "PRODUCT_EXCLUDED" : !yes ? "SCOPE_UNCLEAR" : (o.productSupport ?? "SUPPORT_UNKNOWN"),
    { reference: "products / support" },
  );
}
export function personalization(b: Buyer, o: Option) {
  const s = o.personalizationSupport,
    scope = o.personalizationScope;
  const result = (status: Verdict, reason: string) =>
    check(
      "personalization",
      b.personalization! + (b.inHouseRequired ? " in-house" : ""),
      [s ?? "Unknown", scope, o.execution].filter(Boolean).join(" · "),
      status,
      reason,
      { reference: "personalization / execution / limits", condition: o.conditions },
    );
  if (!scope || !same(scope, b.product)) return result("UNKNOWN", "WRONG_SCOPE");
  if (s === "NO" || o.excluded.some((x) => same(x, b.personalization!)))
    return result("FAIL", "INDIVIDUAL_EXCLUDED");
  if (b.inHouseRequired && o.execution === "OUTSOURCED") return result("FAIL", "IN_HOUSE_REQUIRED");
  if (s !== "YES" || o.execution !== "IN_HOUSE" || o.conditions)
    return result(
      "UNKNOWN",
      s === "DISPUTED"
        ? "DISPUTED"
        : o.execution === "OUTSOURCED"
          ? "EXTERNAL_DEPENDENCY"
          : "INDIVIDUAL_UNCONFIRMED",
    );
  return result("PASS", "INDIVIDUAL_SUPPORTED");
}
export function dependency(root: string, o: Option, limit = 24) {
  const nodes = o.workflow ?? [];
  const known = new Map(nodes.map((n) => [n.id, n]));
  const path = new Set<string>(),
    seen = new Set<string>();
  const reasons = new Set<string>();
  let denied = false;
  function walk(id: string) {
    if (path.has(id)) {
      reasons.add("cycle");
      return;
    }
    if (seen.has(id)) return;
    if (seen.size >= limit) {
      reasons.add("truncated");
      return;
    }
    seen.add(id);
    const n = known.get(id);
    if (!n) {
      reasons.add("missing " + id);
      return;
    }
    if (n.support === "NO") {
      denied = true;
      reasons.add("denied " + id);
    } else if (n.external || n.support !== "YES") reasons.add("unresolved " + id);
    path.add(id);
    for (const next of n.requires) walk(next);
    path.delete(id);
  }
  if (known.size !== nodes.length) reasons.add("contradictory nodes");
  else walk(root);
  return check(
    "process",
    root,
    [...seen].join(" → "),
    denied ? "FAIL" : reasons.size ? "UNKNOWN" : "PASS",
    denied ? "DEPENDENCY_DENIED" : reasons.size ? "DEPENDENCY_OPEN" : "WORKFLOW_SUPPORTED",
    { condition: [...reasons].sort().join(", "), reference: "process / published workflow" },
  );
}
export function extra(b: Buyer, o: Option): Check[] {
  return b.extra.map((e, n) => {
    const scoped = [
      "method",
      "customization",
      "finishing",
      "packaging",
      "construction",
      "color",
      "material",
    ].includes(e.field);
    const excluded = scoped && o.excluded.some((x) => same(x, e.value));
    const allowed = scoped && e.field !== "material" && o.supported.some((x) => same(x, e.value));
    // Capability to do something does not mean it is unavoidable.
    const verdict = e.excluded
      ? excluded
        ? "PASS"
        : "UNKNOWN"
      : excluded
        ? "FAIL"
        : allowed
          ? "PASS"
          : "UNKNOWN";
    return check(
      e.field,
      e.value,
      excluded ? "Explicitly excluded" : allowed ? e.value : "Unknown",
      verdict,
      verdict === "UNKNOWN" ? "UNRESOLVED_TERM" : verdict === "FAIL" ? "EXCLUDED" : "DECLARED",
      {
        id: e.field + "-" + n,
        mandatory: !e.preference,
        operator: e.excluded ? "exclude" : "is",
        reference: "customization / process / limits",
      },
    );
  });
}
