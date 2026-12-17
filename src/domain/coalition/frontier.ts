import type { Plan } from "./search";
export const priorities = ["Cost", "Arrival", "Suppliers", "Handoffs"] as const;
export type Priority = (typeof priorities)[number];
export const vector = (p: Plan) => [
  p.cost.high ?? Infinity,
  p.schedule.latest.day ?? Infinity,
  p.suppliers,
  p.handoffs,
  p.issues.length,
];
export function dominates(a: Plan, b: Plan) {
  const x = vector(a),
    y = vector(b);
  return x.every((v, i) => v <= y[i]) && x.some((v, i) => v < y[i]);
}
export function comparePlans(plans: Plan[], priority: Priority) {
  const index = priorities.indexOf(priority);
  const eligible = plans
    .filter((p) => p.status === "eligible")
    .sort((a, b) => vector(a)[index] - vector(b)[index] || a.key.localeCompare(b.key));
  const frontier = eligible.filter((b) => !eligible.some((a) => dominates(a, b)));
  const baseline = eligible.filter((p) => p.suppliers === 1);
  const pending = plans
    .filter((p) => p.status === "unresolved")
    .sort((a, b) => a.issues.length - b.issues.length || a.key.localeCompare(b.key));
  const conflicts = plans.filter((p) => p.status === "conflict");
  return { frontier, baseline, pending, conflicts, eligible };
}
