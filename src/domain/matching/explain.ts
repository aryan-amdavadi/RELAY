import type { Buyer, Check } from "./contracts";
const reasons: Record<string, string> = {
  INDIVIDUAL_EXCLUDED: "The option explicitly excludes individual printing.",
  IN_HOUSE_REQUIRED: "Outsourcing conflicts with the in-house requirement.",
  WRONG_SCOPE: "The process has no applicable product scope.",
  STALE_CLAIM: "The declaration needs a fresh review.",
  MISSING_BOUND: "At least one order limit is missing.",
  OUTSIDE_BOUNDS: "The requested quantity is outside the declared limits.",
  BATCH_MISMATCH: "The exact order would require rounding.",
  BATCH_UNKNOWN: "The bounds alone do not establish a permitted order multiple.",
  RANGE_INTENT: "Confirm the exact quantity or range needed for this product.",
  CAPACITY_SCOPE: "The capacity declaration is for a different unit or an unresolved order scope.",
  PRICE_MISSING: "A comparable delivered price is missing.",
  BUYER_BASIS: "Clarify the applicable price basis or operator.",
  CURRENCY_MISMATCH: "There is no authorized currency conversion.",
  CAPACITY_MISSING: "Availability alone cannot establish remaining production units.",
  ARRIVAL_MISSING: "No scoped arrival interval is available. Dispatch and lead time are insufficient.",
  EXTERNAL_DEPENDENCY: "Subcontracted work needs confirmation.",
  SERVICE_UNKNOWN: "Published coverage does not establish delivery to every stop.",
  UNRESOLVED_TERM: "This term needs separate confirmation.",
  PARTIAL_SCAN: "Additional configurations have not been evaluated.",
};
export const explain = (c: Check) => reasons[c.reason] ?? c.reason.replaceAll("_", " ").toLowerCase();
export type Question = {
  recipient: "Buyer" | "Supplier";
  ids: string[];
  question: string;
  answer: string;
  why: string;
};
export function questions(b: Buyer, checks: Check[]) {
  const order = [
    "personalization",
    "budget",
    "delivery",
    "quantity",
    "capacity",
    "region",
    "verification",
  ];
  const open = checks.filter((x) => x.verdict === "UNKNOWN" && x.mandatory);
  const priority = (c: Check) => (order.includes(c.dimension) ? order.indexOf(c.dimension) : 99);
  const grouped = new Map<string, Question>();
  for (const c of open.sort((a, b) => priority(a) - priority(b) || a.id.localeCompare(b.id))) {
    const buyer =
      ["BUYER_BASIS", "RANGE_INTENT", "PARTIAL_SCAN"].includes(c.reason) ||
      ["order scope", "scope"].includes(c.dimension);
    const count = b.quantity + " " + b.unit;
    const prompts: Record<string, string> = {
      budget:
        "What is the " +
        (b.perUnit ? "price per " + b.unit : "total for all " + count) +
        ", including setup, printing, tax and delivery to " +
        b.destination +
        "?",
      delivery: "What is the earliest and latest arrival at " + b.destination + " for " + count + "?",
      personalization:
        "Can you print " + b.quantity + " different names, one per item, on these " + b.product + "?",
      quantity:
        "Can you supply exactly " + count + " without rounding? State the order limits and multiple.",
      capacity:
        "How many " + b.unit + " remain for this production window after commitments and downtime?",
      region: "Can you deliver to " + [b.destination, ...b.additional].join(" and ") + "?",
      verification: "What current evidence covers this specific personalization process?",
    };
    const question = buyer
      ? "Can you clarify " + c.dimension + " for this revision?"
      : (prompts[c.dimension] ??
        "Can you confirm the " + c.dimension + " requirement (" + c.expected + ") for this option?");
    const key = JSON.stringify([buyer, c.line, c.dimension, c.expected, c.operator, question]);
    const prior = grouped.get(key);
    if (prior) {
      prior.ids.push(c.id);
      continue;
    }
    grouped.set(key, {
      recipient: buyer ? "Buyer" : "Supplier",
      ids: [c.id],
      question,
      answer: c.expected,
      why: explain(c),
    });
  }
  return [...grouped.values()];
}
