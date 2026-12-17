import type { Offer } from "./contracts";
import { assess } from "./assess";
import type { Decision } from "./analyze";
export type Item = { id: string; input: Offer };
export function group(x: Offer) {
  return JSON.stringify([
    x.scope,
    x.product,
    x.buyerQuantity,
    x.unit,
    x.destinations,
    x.arrivalBy,
    x.strictArrival,
    x.currency,
    x.budgetMinor,
    x.budgetOperator,
    x.budgetRequired,
    [...x.selected].sort(),
    [...x.requiredExtras].sort(),
    "DELIVERED",
  ]);
}
export function compare(items: Item[]) {
  const ranked = new Map<string, Map<number, string[]>>();
  const results = new Map<string, Decision>();
  for (const { id, input } of items) {
    if (results.has(id)) throw Error("Duplicate offer");
    const decision = assess(input);
    if (decision.state === "OMIT" || decision.state === "DENY") continue;
    results.set(id, decision);
    if (!decision.eligible || decision.lower == null) continue;
    const key = group(input);
    const amounts = ranked.get(key) ?? new Map<number, string[]>();
    const tie = amounts.get(decision.lower) ?? [];
    tie.push(id);
    amounts.set(decision.lower, tie);
    ranked.set(key, amounts);
  }
  const groups = [...ranked].map(([key, amounts]) => ({
    key,
    tiers: [...amounts].sort(([a], [b]) => a - b).map(([total, ids]) => ({ total, ids: ids.sort() })),
  }));
  return { results, groups };
}
