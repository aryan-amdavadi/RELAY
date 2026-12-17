import { overCeiling } from "../matching/commercial";
import type { Offer } from "./contracts";
import type { calculate } from "./calculate";
export function bounds(
  x: Offer,
  { lower: l, upper: u }: Pick<ReturnType<typeof calculate>, "lower" | "upper">,
) {
  const max = x.budgetMinor,
    op = x.budgetOperator;
  const state = l !== null && l === u ? "EXACT" : l !== null && u !== null ? "RANGE" : "OPEN";
  if (l !== null && u !== null && l > u) throw Error("INVALID_RANGE");
  if (x.currency !== x.buyerCurrency) return { state, budget: "UNKNOWN", reason: "CURRENCY_MISMATCH" };
  if (max === null)
    return {
      state,
      budget: x.budgetRequired ? "UNKNOWN" : "NONE",
      reason: x.budgetRequired ? "CEILING_REQUIRED" : "No ceiling supplied",
    };
  if (l !== null && overCeiling(l, max, op))
    return {
      state,
      budget: "FAIL",
      reason: state !== "EXACT" ? "FLOOR_OVER_CEILING" : l === max ? "STRICT_CEILING" : "OVER_CEILING",
    };
  if (u !== null && !overCeiling(u, max, op))
    return {
      state,
      budget: "PASS",
      reason: state !== "EXACT" ? "BOUNDED" : u === max ? "AT_CEILING" : "COMPLETE",
    };
  return { state, budget: "UNKNOWN", reason: state === "RANGE" ? "STRADDLES" : "UNPRICED_MANDATORY" };
}
