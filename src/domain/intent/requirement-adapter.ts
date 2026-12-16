import { requirementSchema, type Requirement } from "../requirements";
import { daysBetween, today } from "./dates";
import type { Intent } from "./schemas";

// A single Phase 01 limit cannot represent a range, estimate, or per-unit cap.
// Retain the full snapshot even when a comparison projection is unavailable.
export function toRequirement(intent: Intent): { intent: Intent; requirement: Requirement | null } {
  if (!intent.confirmed || !intent.ready) throw Error("Buyer confirmation required.");
  const { quantity, budget, deadline, destination, personalization } = intent.fields;
  const q = quantity.facts[0],
    price = budget.facts[0],
    arrival = deadline.facts[0];
  if (
    [quantity, budget, deadline, destination].some((f) => f.facts.length !== 1) ||
    q.operator !== "=" ||
    !q.count ||
    !price.money ||
    price.money.basis !== "total" ||
    !["<", "<="].includes(price.operator) ||
    !arrival.date ||
    !["<", "<="].includes(arrival.operator)
  )
    return { intent, requirement: null };
  const unchecked = intent.constraints
    .filter(
      (c) =>
        !["budget", "deadline", "quantity", "destination"].includes(c.field) &&
        ["mandatory", "excluded"].includes(c.priority),
    )
    .map((c) => c.field + " · " + c.value);
  const parsed = requirementSchema.safeParse({
    quantity: q.count.amount,
    description: intent.original,
    destination: destination.value,
    printing: personalization.value === "Yes",
    operator: price.operator === "<" ? "under" : "up to",
    budgetPaise: price.money.paise,
    days: daysBetween(today(intent.created), arrival.date) - (arrival.operator === "<" ? 1 : 0),
    unchecked,
  });
  return { intent, requirement: parsed.success ? parsed.data : null };
}
