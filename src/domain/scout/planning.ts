import { z } from "zod";
import { request, ref, type Buyer, type Outcome } from "../matching/contracts";
export const purposes = z.enum([
  "CAPABILITY_CLARIFICATION",
  "COMMERCIAL_CLARIFICATION",
  "REQUEST_FOR_QUOTATION",
  "AVAILABILITY_CONFIRMATION",
  "DELIVERY_CONFIRMATION",
  "RESPONSE_FOLLOW_UP",
]);
export type Purpose = z.infer<typeof purposes>;
export const target = request
  .pick({ id: true, version: true, revision: true, limit: true })
  .extend({ run: z.uuid(), state: ref, ref });
export type Target = z.infer<typeof target>;
const list = z.array(z.string().trim().min(1).max(100)).max(20).default([]);
export const policy = z
  .strictObject({
    enabled: z.boolean().default(false),
    categories: list,
    regions: list,
    min: z.int().positive().nullable().default(null),
    max: z.int().positive().nullable().default(null),
    unit: z.string().max(30).default(""),
    pause: z.iso.date().nullable().default(null),
    notifications: z.boolean().default(true),
    interval: z.int().min(1).max(90).default(3),
    preference: z.enum(["Structured", "Clarify first"]).default("Structured"),
  })
  .refine((p) => (!p.min || !p.max || p.min <= p.max) && (!(p.min || p.max) || !!p.unit));
export function eligible(p: z.infer<typeof policy>, b: Buyer, category: string, t: string) {
  const accepts = (a: string[], x: string) =>
    !a.length || a.some((v) => v.toLowerCase() === x.trim().toLowerCase());
  return (
    p.enabled &&
    (!p.pause || p.pause < t.slice(0, 10)) &&
    accepts(p.categories, category) &&
    [b.destination, ...b.additional].every((x) => accepts(p.regions, x)) &&
    (!(p.min || p.max) ||
      (p.unit === b.unit && b.quantity >= (p.min ?? 0) && b.quantity <= (p.max ?? Infinity)))
  );
}
export function purposeAllowed(p: Purpose, outcome: Outcome, open: number) {
  return (
    outcome !== "CONFLICT" ||
    (open > 0 && (p === "CAPABILITY_CLARIFICATION" || p === "RESPONSE_FOLLOW_UP"))
  );
}
