import { assess } from "./assess";
import type { Offer } from "./contracts";
import { group } from "./compare";
export function changes(previous: Offer, current: Offer) {
  const before = assess(previous),
    after = assess(current);
  const fields = (x: Offer) => ({
    quantity: x.quoteQuantity,
    base: [x.unitMinor, x.baseMinor, x.terms.basis, x.terms.tiers],
    charges: x.terms.extras.filter((c) => c.disposition !== "DISCOUNT"),
    discounts: x.terms.extras.filter((c) => c.disposition === "DISCOUNT"),
    timing: x.arrivalWindow,
    validity: [x.terms.start, x.terms.end, x.expiry, x.responseEnd],
    scope: [
      x.scope,
      x.scopeMatches,
      x.product,
      x.destinations,
      x.currency,
      x.terms.delivered,
      x.selected,
    ],
    conditions: x.openCondition,
  });
  const a = fields(previous),
    b = fields(current);
  const changed = (Object.keys(a) as (keyof typeof a)[]).filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
  const comparable =
    group(previous) === group(current) &&
    previous.terms.delivered &&
    current.terms.delivered &&
    before.state === "EXACT" &&
    after.state === "EXACT" &&
    before.expiry &&
    after.expiry &&
    !previous.openCondition &&
    !current.openCondition &&
    !before.reasons.includes("CONDITION_OPEN") &&
    !after.reasons.includes("CONDITION_OPEN");
  const difference = comparable ? after.lower! - before.lower! : null;
  let percent: string | null = null;
  if (difference !== null && before.lower) {
    const n = BigInt(Math.abs(difference)) * 10000n,
      d = BigInt(before.lower);
    const rounded = (n + d / 2n) / d;
    percent =
      (difference < 0 ? "-" : "") +
      rounded / 100n +
      "." +
      (rounded % 100n).toString().padStart(2, "0") +
      "%";
  }
  return {
    changed,
    difference,
    percent,
    from: [before.state, before.budget, before.eligible],
    to: [after.state, after.budget, after.eligible],
    prior: a,
  };
}
