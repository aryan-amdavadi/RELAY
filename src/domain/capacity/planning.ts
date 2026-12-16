import { z } from "zod";
import { units } from "../capabilities/taxonomy";
import { note } from "../suppliers/profile";
export const basis = z.strictObject({ capability: z.uuid(), from: z.iso.date(), to: z.iso.date() });
export const declaration = basis
  .extend({
    resource: z.union([z.literal(""), z.uuid()]).default(""),
    kind: z.enum(["Effective", "Theoretical", "Commitment", "Planning hold", "Unavailable"]),
    quantity: z.coerce.number().int().positive().max(999999999),
    unit: z.enum(units),
    period: z.enum(["working day", "week", "hour"]),
    assumptions: note,
  })
  .refine((r) => r.from <= r.to);
export type Plan = z.infer<typeof declaration> & {
  revision: number;
  bottleneck: string;
  observed: string;
};
export function remaining(plans: Plan[], capability: string, revision: number, date: string) {
  const rows = plans.filter((r) => r.from <= date && r.to >= date && r.kind !== "Theoretical");
  const local = rows.filter((r) => r.capability === capability);
  const latest = local.find((r) => r.kind === "Effective");
  if (!latest || latest.revision !== revision) return null;
  // Newest first. Alternative machine rates cannot be safely added together.
  if (
    local.some((r) => r.resource !== latest.resource) ||
    (latest.bottleneck &&
      rows.some((r) => r.capability !== capability && r.bottleneck === latest.bottleneck))
  )
    return null;
  let committed = 0,
    unavailable = 0;
  for (const r of local) {
    if (r.kind === "Effective") continue;
    if (r.unit !== latest.unit || r.period !== latest.period || r.revision !== revision) return null;
    if (r.kind === "Unavailable") unavailable += r.quantity;
    else committed += r.quantity;
  }
  return {
    declared: latest.quantity,
    committed,
    unavailable,
    remaining: Math.max(0, latest.quantity - committed - unavailable),
    period: latest.period,
    unit: latest.unit,
    observed: latest.observed,
  };
}
export function localDate(now: Date, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
