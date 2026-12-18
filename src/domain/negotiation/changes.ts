import type { Commercial } from "./normalize";
import type { Change, Issue, Policy } from "./contracts";
export function describe(x: Commercial, p: Policy, change: Change) {
  const t = x.terms;
  const before: Record<Issue, number | boolean | null> = {
    unit: t.basis === "PIECE" ? t.unitPrice : null,
    quantity: t.quantity,
    deposit: t.deposit,
    days: t.paymentDays,
    shift: 0,
    freight: null,
    tooling: null,
    packaging: null,
    inspection: null,
    warranty: null,
  };
  const benefits: Record<Issue, string> = {
    unit: "Change purchase price",
    quantity: "Explore a volume tier",
    deposit: "Rebalance advance cash",
    days: "Defer balance after delivery",
    shift: "Adjust delivery timing",
    freight: "Include freight",
    tooling: "Include tooling",
    packaging: "Include packaging",
    inspection: "Require inspection",
    warranty: "Request warranty days",
  };
  return (Object.keys(change) as Issue[]).sort().flatMap((key) => {
    const from = before[key],
      to = change[key]!;
    if (from === to) return [];
    const give =
      key === "quantity" ||
      (key === "deposit" && (from == null || Number(to) > Number(from))) ||
      (key === "shift" && Number(to) > 0) ||
      (key === "unit" && (from == null || Number(to) > Number(from)));
    return [
      {
        key,
        from,
        to,
        give,
        objective: benefits[key],
        supplierEffect: give
          ? "Potential flexibility or consideration, subject to supplier review"
          : null,
        approval: p.approve.includes(key),
        operational: ["quantity", "shift", "inspection", "packaging", "freight", "tooling"].includes(
          key,
        ),
        evidence: "Require supplier confirmation of revised scope",
      },
    ];
  });
}
export type Delta = ReturnType<typeof describe>;
