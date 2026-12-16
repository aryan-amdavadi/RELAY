import { begin, revise, difference } from "../intent/versioning";
import type { Intent } from "../intent/schemas";
export const changes = [
  "budget",
  "deadline",
  "quantity",
  "material",
  "customization",
  "destination",
  "packaging",
  "preferences",
] as const;
export function scenario(i: Intent, field: (typeof changes)[number], value: string, now: string) {
  const action = { type: "correct" as const, field, value };
  const next = revise(begin(i), action, now).at(-1)!.snapshot;
  const delta = difference(i, next);
  if (!delta.length || next.confirmed) throw Error("No hypothetical change");
  return {
    action,
    before: i.fields[field].value,
    after: next.fields[field].value,
    delta,
    ready: next.ready,
    missing: next.missing,
    conflicts: next.conflicts.map((c) => c.reason),
    impact: "Market impact unknown. No supplier quotation was evaluated.",
  };
}
