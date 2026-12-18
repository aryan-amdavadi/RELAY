import { issue, type Policy, type Status, type Change } from "./contracts";
import { normalize, type Commercial } from "./normalize";
import { exposure, difference } from "./cost";
import { barriers } from "./limits";
import { describe } from "./changes";
import { ladder } from "./concessions";
export function verdict(fail: string[], missing: string[], approval: boolean): Status {
  return fail.length
    ? "INFEASIBLE"
    : approval
      ? "APPROVAL"
      : missing.length
        ? "INSUFFICIENT"
        : "FEASIBLE";
}
export function evaluate(x: Commercial, p: Policy, c: Change, spent = 0, capacity?: number) {
  const i = structuredClone(x.input),
    delta = describe(x, p, c),
    plan = ladder(delta, p, spent);
  const fail: string[] = [],
    missing: string[] = [];
  if (Object.keys(c).some((k) => !p.allow.includes(issue.parse(k)))) fail.push("Unpermitted term");
  if (plan.exhausted) fail.push("Concession limit");
  if (plan.unmatched) missing.push("Require reciprocal terms");
  if (x.contradictions.length || x.d.state === "SCOPE_MISMATCH" || x.d.state === "REVIEW")
    missing.push("Reconcile original terms");
  if (!x.valid) (x.validity === "EXPIRED" ? fail : missing).push(x.validity);
  if (i.currency !== i.buyerCurrency) fail.push("Currency mismatch");
  if (c.quantity !== undefined && c.quantity !== i.quoteQuantity) {
    if (c.quantity < i.buyerQuantity) fail.push("Demand shortfall");
    if (capacity !== undefined && c.quantity > capacity) fail.push("Capacity exceeded");
    else missing.push("Reconfirm revised demand and capacity");
    if (!i.terms.tierMode && i.unitMinor === null && c.unit === undefined)
      missing.push("Requote order basis");
    i.quoteQuantity = i.buyerQuantity = c.quantity;
  }
  if (c.unit !== undefined) {
    if (i.terms.basis !== "PIECE" || i.terms.tiers.length)
      missing.push("Confirm replacement per-piece basis");
    i.unitMinor = c.unit;
    i.baseMinor = null;
    i.terms.tiers = [];
    i.terms.tierMode = null;
    i.terms.basis = "PIECE";
  }
  if (c.shift && i.arrivalWindow) {
    const move = (day: string) =>
      new Date(Date.parse(day) + c.shift! * 86400000).toISOString().slice(0, 10);
    i.arrivalWindow = [move(i.arrivalWindow[0]), move(i.arrivalWindow[1])];
    if (i.arrivalWindow[0] < i.now.slice(0, 10)) fail.push("Past arrival");
  }
  for (const key of ["freight", "tooling", "packaging"] as const)
    if (c[key]) {
      const term = i.terms.extras.find((f) => f.key.toLowerCase() === key);
      if (!term || term.disposition !== "EXTRA" || term.amount == null)
        missing.push("Confirm " + key + " coverage");
      else term.disposition = "WAIVED";
    }
  if (c.inspection || c.warranty || c.packaging)
    missing.push("Verify technical and contractual changes");
  if (c.deposit !== undefined) {
    i.terms.extras = i.terms.extras.filter((e) => e.disposition !== "ADVANCE");
    i.terms.extras.push({
      key: "Proposed deposit",
      amount: c.deposit,
      basis: "ORDER",
      required: true,
      disposition: "ADVANCE",
      rateBps: null,
      taxBase: null,
      rounding: null,
      wording: "",
      condition: "",
    });
  }
  if (delta.length) i.statedTotalMinor = null;
  const y = normalize(i),
    b = barriers(y, p);
  fail.push(...b.fail);
  missing.push(...b.missing);
  if (p.minDays && c.days === undefined) missing.push("Payment schedule");
  if (c.days !== undefined && c.days < (p.minDays ?? 0)) fail.push("Payment term");
  if (i.terms.minimum && i.quoteQuantity < i.terms.minimum) fail.push("Minimum order");
  if (
    y.d.budget === "FAIL" ||
    y.d.arrival === "FAIL" ||
    [i.availability, i.technical, i.region].includes("FAIL") ||
    y.d.reasons.some((r) => ["ADVANCE_EXCEEDS_TOTAL", "INVALID_AMOUNT", "MULTIPLE_UNCLEAR"].includes(r))
  )
    fail.push(...y.d.reasons);
  if (!y.d.eligible) missing.push(...y.unknown, ...y.d.reasons);
  const cost = exposure(y, c.days ?? null, p.rateBps);
  const status = verdict(fail, missing, plan.approval);
  return {
    status,
    fail: [...new Set(fail)],
    missing: [...new Set(missing)],
    plan,
    delta,
    cost,
    difference: difference(exposure(x), cost),
    terms: y.terms,
    change: c,
  };
}
export type Evaluation = ReturnType<typeof evaluate>;
