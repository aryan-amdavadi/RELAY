import type { Offer } from "./contracts";
import type { Decision } from "./analyze";
export function thresholds(x: Offer, d: Decision, leading: number | undefined) {
  const cost = d.cost;
  if (
    !cost ||
    d.state !== "OPEN" ||
    d.lower == null ||
    x.currency !== x.buyerCurrency ||
    !cost.missing.length ||
    !x.terms.remainderIncluded ||
    !x.terms.delivered ||
    d.issues.some((i) => i.code !== "UNPRICED_MANDATORY") ||
    cost.trace.some((t) => (t.effect === "OPEN" ? t.low !== null : t.low !== t.high))
  )
    return null;
  const ceiling =
    x.budgetMinor === null ? null : x.budgetMinor - d.lower - (x.budgetOperator === "LT" ? 1 : 0);
  const tie = leading === undefined ? null : leading - d.lower;
  return { combined: cost.missing.length > 1, ceiling, tie, beat: tie === null ? null : tie - 1 };
}
