import type { Report } from "../alternatives/find";
import { barriers } from "./limits";
import type { Policy } from "./contracts";
import type { Commercial } from "./normalize";
import { group } from "../pricing/compare";
export function fallback(x: Commercial, p: Policy, others: Commercial[], finder?: Report) {
  if (others.length > 1000) throw Error("Pool bound");
  const quotes = [x, ...others]
    .filter((a) => group(a.input) === group(x.input))
    .map((a, i) => {
      const b = barriers(a, p),
        usable = a.d.eligible && !b.fail.length && !b.missing.length && !p.minDays;
      return {
        kind: i ? "Other offer" : "Retain",
        usable,
        low: a.d.lower ?? null,
        high: a.d.upper ?? null,
        arrival: a.terms.window,
        quantity: a.terms.quantity,
        reason: [
          ...a.d.reasons,
          ...b.fail,
          ...b.missing,
          ...(p.minDays ? ["Payment timing unknown"] : []),
        ],
        validity: a.validity,
      };
    });
  const plans = (finder ? [finder.baseline, ...finder.rows] : []).map((r) => {
    const cost = r.after?.cost[1],
      usable =
        r.status === "FEASIBLE" &&
        cost != null &&
        cost <= (p.maximum ?? Infinity) &&
        !p.certificate &&
        p.maxDeposit === undefined &&
        !p.deadline &&
        !p.minDays &&
        !!r.after &&
        r.after.usable >= (p.minimum ?? x.input.buyerQuantity);
    return {
      kind: "key" in r ? "Plan" : "Reviewed plan",
      key: "key" in r ? r.key : null,
      usable,
      low: r.after?.cost[0] ?? null,
      high: cost ?? null,
      arrival: r.after?.arrival,
      quantity: r.after?.usable,
      status: r.status,
      reason: [
        ...("why" in r ? r.why : r.checks.filter((c) => c.outcome !== "pass").map((c) => c.reason)),
        ...(usable ? [] : ["Recheck private limits and scope"]),
      ],
      risk: r.risk,
      burden: "burden" in r ? r.burden : 0,
      frontier: "frontier" in r && r.frontier,
      suppliers: r.suppliers,
      transfers: r.transfers,
      changes: r.change.delta.map((d) => d.task),
    };
  });
  const choices = [...quotes, ...plans];
  const best =
    choices.filter((q) => q.usable && q.high != null).sort((a, b) => a.high! - b.high!)[0] ?? null;
  return {
    choices,
    best,
    stop: "Defer without agreement",
    switchCost: null,
    stronger:
      !!best &&
      best.kind !== "Retain" &&
      (!quotes[0].usable || (x.d.lower != null && best.high! < x.d.lower)),
    note: "Compared on verified scope and upper cost before unknown switching costs. Recheck availability.",
  };
}
export type Fallback = ReturnType<typeof fallback>;
