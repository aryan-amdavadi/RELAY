import type { Policy } from "./contracts";
import type { Delta } from "./changes";
export function ladder(d: Delta, p: Policy, spent: number) {
  const requests = d.filter((x) => !x.give).map((x) => x.key);
  const steps = d
    .filter((x) => x.give)
    .map((v, i) => ({
      order: spent + i + 1,
      term: v.key,
      value: v.to,
      from: v.from,
      reciprocal: requests,
      condition: "Only if the requested terms are confirmed together",
      reversible: "Unsent only",
      approval: v.approval,
      operational: v.operational,
      priceDelta: v.key === "deposit" && typeof v.from === "number" ? Number(v.to) - v.from : null,
    }));
  return {
    steps,
    spent,
    remaining: Math.max(0, p.concessions - spent - steps.length),
    exhausted: spent + steps.length > p.concessions,
    unmatched: !!steps.length && !requests.length,
    approval: d.some((v) => v.approval),
  };
}
