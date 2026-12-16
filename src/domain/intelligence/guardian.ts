import type { Claim } from "./contracts";
import type { Intent } from "../intent/schemas";
export type Protected = { field: string; value: string; reason: string };
export function locks(intent: Intent): Protected[] {
  return Object.values(intent.fields).flatMap((f) =>
    f.facts.map((fact) => ({
      field: f.id,
      value: fact.value,
      reason:
        intent.corrections[f.id] !== undefined
          ? "User correction"
          : intent.confirmed
            ? "Confirmed revision"
            : fact.priority + " · " + fact.operator + " " + fact.unit,
    })),
  );
}
export function guard(existing: Protected[], claim: Claim) {
  const facts = existing.filter((f) => f.field === claim.field);
  const same = facts.length > 0 && facts.every((f) => f.value === claim.value);
  return {
    facts,
    same,
    conflict: !!facts.length && !same,
    mayWrite: false as const,
    reason: facts.length
      ? "Preserve " + facts.map((f) => f.reason).join(", ")
      : "Requires explicit review. Missing facts stay unknown.",
  };
}
