import type { Commercial } from "./normalize";
import type { Policy } from "./contracts";
export function limits(x: Commercial, p: Policy) {
  const { input: i } = x;
  const max = Math.min(
    p.maximum ?? Infinity,
    i.budgetMinor === null ? Infinity : i.budgetMinor - Number(i.budgetOperator === "LT"),
  );
  return {
    max: Number.isFinite(max) ? max : null,
    min: Math.max(i.buyerQuantity, p.minimum ?? 1, i.terms.minimum ?? 1),
    latest: [i.arrivalBy, p.deadline].filter((v): v is string => !!v).sort()[0] ?? null,
  };
}
export function barriers(x: Commercial, p: Policy) {
  const { max, min, latest } = limits(x, p),
    t = x.terms,
    fail: string[] = [],
    missing: string[] = [];
  function ceiling(label: string, b: number | undefined | null, n: number | null | undefined) {
    if (b == null) return;
    if (n == null) missing.push(label);
    else if (n > b) fail.push(label);
  }
  ceiling("Total ceiling", max, x.d.lower);
  if (max !== null && (x.d.upper == null || x.d.upper > max) && !fail.length)
    missing.push("Cost ceiling uncertain");
  ceiling("Deposit ceiling", p.maxDeposit, t.deposit);
  if (t.quantity < min) fail.push("Insufficient order quantity");
  if (latest && !t.window) missing.push("Delivery window");
  if (latest && t.window && t.window[1] > latest) fail.push("Delivery boundary");
  if (p.certificate) missing.push("Independent certification required");
  return { fail, missing };
}
