import { check, type Buyer, type Option, type Clock, type Verdict } from "./contracts";
import { rupees } from "../requirements";
export function money(n: number | null | undefined, currency?: string | null) {
  return n == null
    ? "Unknown"
    : currency === "INR"
      ? rupees(n)
      : (currency ?? "Unknown currency") + " " + n + " minor units";
}
export function overCeiling(n: number, max: number, op: "LT" | "LTE") {
  return op === "LT" ? n >= max : n > max;
}
export function budget(b: Buyer, o: Option) {
  const max = b.totalCeilingMinor,
    same = o.priceCurrency === b.currency;
  const observed = b.perUnit ? o.unitPrice : o.finalOrderTotalMinor;
  const result = (v: Verdict, r: string, value = observed, floor = false) =>
    check(
      "budget",
      money(max, b.currency),
      (floor ? "At least " : "") + money(value, o.priceCurrency),
      v,
      r,
      {
        operator: b.ceilingOperator === "LT" ? "<" : "≤",
        basis:
          (b.perUnit ? "Per " + b.unit : "Order total") +
          " · setup, customization, tax and delivery" +
          (o.priceBasisComplete ? " included" : " unresolved"),
        reference: "comparable price",
      },
    );
  if (max == null) return result("UNKNOWN", "BUYER_BASIS");
  if (!same) return result("UNKNOWN", o.priceCurrency ? "CURRENCY_MISMATCH" : "PRICE_MISSING");
  const over = (n: number) => overCeiling(n, max, b.ceilingOperator);
  if (!b.perUnit && o.priceBasisComplete && observed != null && o.floor != null && o.floor > observed)
    return result("UNKNOWN", "CONTRADICTORY_TOTAL");
  if (!b.perUnit && o.floor != null && over(o.floor))
    return result("FAIL", "MANDATORY_FLOOR", o.floor, true);
  if (observed == null || (b.perUnit && o.unit !== b.unit)) return result("UNKNOWN", "PRICE_MISSING");
  if (!o.priceBasisComplete) return result("UNKNOWN", "CHARGES_OPEN");

  return over(observed) ? result("FAIL", "OVER_BUDGET") : result("PASS", "WITHIN_BUDGET");
}
export function verification(b: Buyer, o: Option, c: Clock) {
  const until = o.validUntil;
  const expired =
    until && Date.parse(until) <= Math.max(Date.parse(c.asOf), b.through ? Date.parse(b.through) : 0);
  const valid = o.verification === "CURRENT_IN_SCOPE" && !expired && (!b.through || !!until);
  return check(
    "verification",
    "Current proof for individual personalization" + (b.through ? " through " + b.through : ""),
    expired ? "Expired" : (o.verification ?? "Unknown"),
    valid ? "PASS" : "UNKNOWN",
    valid ? "IN_SCOPE" : expired ? "PROOF_EXPIRED" : "PROOF_UNRESOLVED",
    { reference: "evidence scope / state", validUntil: until },
  );
}
