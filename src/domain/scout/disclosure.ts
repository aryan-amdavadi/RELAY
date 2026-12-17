import type { Buyer, Check } from "../matching/contracts";
import type { Plan } from "./builder";
export const breakdown = [
  "base",
  "setup",
  "customization",
  "packaging",
  "tax",
  "shipping",
  "other",
] as const;
// Never copy question text from matching. It may interpolate the city or budget.
export function preview(plan: Plan, b: Buyer, checks: Check[], name: string) {
  const s = plan.settings;
  const prompts: Record<string, string> = {
    product: "Can you supply this product?",
    quantity: "Can you meet the exact order without rounding? Confirm minimum, maximum and batch size.",
    capacity: "How many units remain for this order after other commitments?",
    delivery: "What is the earliest and latest arrival, including production and transit?",
    region: "Can you deliver to every requested destination?",
    personalization: "Can you print a different name on each item in-house for this product?",
    budget: "What is the all-inclusive total in minor units? Include the breakdown and validity below.",
    verification: "Which current public evidence covers this process?",
  };
  const questions = plan.asks.map((a) => {
    const edit = s.edits[a.id];
    const prompt =
      (prompts[a.category] ?? "Can you confirm the requested " + a.category + "?") +
      (edit && edit !== "Standard" ? " " + edit + "." : "");
    return { id: a.id, category: a.category, prompt, kind: a.kind, required: a.required };
  });
  const specs = checks
    .filter((k) =>
      [
        "material",
        "construction",
        "dimensions",
        "color",
        "customization",
        "finishing",
        "printing",
        "quality",
        "method",
        "packaging",
        "artwork",
        "exclusions",
        "personalization",
      ].includes(k.dimension),
    )
    .map((k) => ({
      field: k.dimension,
      operator: k.operator,
      value: k.expected,
      mandatory: k.mandatory,
    }));
  return {
    ...({} as { coalition?: import("../coalition/brief").TaskBrief }),
    reference: plan.id,
    revision: plan.revision,
    recipient: name,
    purpose: s.purpose,
    channel: plan.channel,
    cost: 0,
    attachments: [],
    notice: "Preliminary and nonbinding. No order or reservation.",
    due: s.due,
    fields: {
      product: b.product,
      quantity: b.quantity,
      unit: b.unit,
      packSize: b.packSize,
      ...(s.city ? { destinations: [b.destination, ...b.additional] } : {}),
      ...(s.deadline ? { arrival: b.arriveBy, strict: b.strictDeadline } : {}),
      ...(s.specs ? { specifications: specs } : {}),
      ...(s.budget ? { budgetMinor: b.totalCeilingMinor, operator: b.ceilingOperator } : {}),
      currency: b.currency,
    },
    questions,
    commercial:
      questions.some((q) => q.category === "budget") || s.purpose === "REQUEST_FOR_QUOTATION"
        ? [...breakdown, "validity", "conditions", "exclusions", "production days", "transit days"]
        : [],
  };
}
export type Preview = ReturnType<typeof preview>;
