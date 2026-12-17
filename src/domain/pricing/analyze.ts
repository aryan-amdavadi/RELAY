import { bounds } from "./bounds";
import { calculate } from "./calculate";
import type { Offer } from "./contracts";
const prompts: Record<string, string> = {
  BOUNDED: "What is the exact delivered price within the stated range?",
  STRADDLES: "What is the exact delivered price within the stated range?",
  TOTAL_MISMATCH: "Which order total applies? Reconcile the stated amount with the breakdown.",
  INCLUSION_CONFLICT: "Which charges are included in the base amount?",
  BASE_MISMATCH: "Please reconcile unit pricing with the extended product amount.",
  ARRIVAL_UNKNOWN: "What is the earliest and latest arrival for this order, including transit?",
  CONDITION_OPEN: "What must happen for these terms to apply?",
  DISCOUNT_UNCERTAIN: "Which discounts apply unconditionally to this order?",
  TAX_BASIS_MISSING: "What taxable amount and rounding method apply?",
  VALIDITY_UNKNOWN: "Until which instant, including time zone, do these prices apply?",
  DUPLICATE_CHARGE: "Are the repeated charges separate obligations or a single fee?",
  REGION_UNKNOWN: "Can you deliver to all requested destinations?",
  AVAILABILITY_UNKNOWN: "How many units remain available for this production window?",
  DELIVERY_BASIS: "Does the price include delivery of the whole order to every agreed destination?",
  TECHNICAL_UNKNOWN: "Which requested specifications can you confirm?",
};
export function issue(code: string, source = "quote", term = "order") {
  return {
    code,
    term,
    source,
    category: code.split("_")[0],
    version: 1,
    status: "OPEN",
    impact: "Blocks exact comparison",
    question:
      prompts[code] ??
      "Please clarify the " + code.replaceAll("_", " ").toLowerCase() + " for this order.",
  };
}
export type Issue = ReturnType<typeof issue>;
export type Decision = {
  state: string;
  budget: string;
  eligible: boolean;
  reasons: string[];
  issues: Issue[];
  lower?: number | null;
  upper?: number | null;
  cost?: ReturnType<typeof calculate>;
  arrival?: string;
  expiry?: string | null;
};
export function withheld(state: string, reason: string): Decision {
  return { state, budget: "NOT_EVALUATED", eligible: false, reasons: [reason], issues: [issue(reason)] };
}
export function analyze(x: Offer): Decision {
  try {
    const cost = calculate(x),
      { lower, upper } = cost;
    if (cost.reasons.includes("TOTAL_MISMATCH"))
      return { ...withheld("REVIEW", "TOTAL_MISMATCH"), cost };
    const { state, budget, reason } = bounds(x, cost);
    const reasons = [...new Set([...cost.reasons, reason])];
    const issues: Issue[] = cost.missing.map((term) => {
      const i = x.terms.extras.findIndex((c) => c.key === term);
      return {
        ...issue("UNPRICED_MANDATORY", i < 0 ? "quote.terms" : "quote.terms.extras[" + i + "]", term),
        question: "What is the total mandatory " + term + " charge for this order?",
      };
    });
    for (const code of reasons)
      if (
        [
          "CURRENCY_MISMATCH",
          "CEILING_REQUIRED",
          "TAX_BASIS_MISSING",
          "CONDITION_OPEN",
          "DISCOUNT_UNCERTAIN",
          "STRADDLES",
          "BOUNDED",
        ].includes(code)
      )
        issues.push(issue(code));
    return { state, budget, eligible: false, lower, upper, reasons, issues, cost };
  } catch (e) {
    return withheld(
      "REVIEW",
      e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : "INVALID_AMOUNT",
    );
  }
}
