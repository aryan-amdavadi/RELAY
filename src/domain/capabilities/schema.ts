import { z } from "zod";
import { label, note, visibility } from "../suppliers/profile";
import { normalize, taxonomy, units } from "./taxonomy";
export const list = (s: string) =>
  s
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
export const amount = z
  .string()
  .regex(/^(?:[1-9]\d{0,8})?$/)
  .default("");
export const size = z
  .string()
  .regex(/^(?:(?:[1-9]\d{0,4}(?:\.\d{1,3})?|0\.(?!0{1,3}$)\d{1,3}))?$/)
  .default("");
const choice = z.enum(["UNKNOWN", "SUPPORTED", "UNSUPPORTED", "CONDITIONAL"]).default("UNKNOWN");
export const spec = z
  .strictObject({
    source: z.string().max(4000).default(""),
    name: label,
    taxonomy: z.enum(["custom", ...taxonomy.map((t) => t.id)]).default("custom"),
    description: note,
    products: note,
    materials: note,
    variant: note,
    thickness: size,
    gsm: amount,
    finish: note,
    color: note,
    recycled: note,
    certification: note,
    minLength: size,
    maxLength: size,
    minWidth: size,
    maxWidth: size,
    minHeight: size,
    maxHeight: size,
    min: amount,
    max: amount,
    unit: z.enum(units),
    customization: note,
    personalization: choice,
    quality: note,
    tolerance: note,
    lead: note,
    capacity: note,
    setup: note,
    inputs: note,
    output: note,
    upstream: note,
    downstream: note,
    execution: z.enum(["UNKNOWN", "IN_HOUSE", "SUBCONTRACTED"]).default("UNKNOWN"),
    regions: note,
    exclusions: note,
    conditions: note,
    support: choice,
    visibility: visibility.default("PRIVATE"),
    status: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
    expiry: z.union([z.literal(""), z.iso.date()]).default(""),
  })
  .refine(
    (s) =>
      [
        [s.min, s.max],
        [s.minWidth, s.maxWidth],
        [s.minHeight, s.maxHeight],
        [s.minLength, s.maxLength],
      ].every(([a, b]) => !a || !b || Number(a) <= Number(b)) &&
      (s.support !== "CONDITIONAL" || s.conditions.length > 0),
  );
export type Claim = z.infer<typeof spec>;
export function compatibility(
  s: Claim,
  q: { quantity?: number; unit?: string; material?: string; customization?: string },
) {
  const excluded = list(s.exclusions).map(normalize);
  const same = q.unit === s.unit;
  if (
    s.support === "UNSUPPORTED" ||
    [q.material, q.customization].some((k) => k && excluded.includes(normalize(k))) ||
    (same && q.quantity && ((s.min && q.quantity < +s.min) || (s.max && q.quantity > +s.max)))
  )
    return "UNSUPPORTED";
  if (
    (q.quantity && (!same || !s.min || !s.max)) ||
    (q.material && !list(s.materials).map(normalize).includes(normalize(q.material))) ||
    (q.customization && !list(s.customization).map(normalize).includes(normalize(q.customization)))
  )
    return "UNKNOWN";
  return s.conditions ? "CONDITIONAL" : s.support;
}
export function restore(raw: unknown) {
  return spec.parse({ ...spec.parse(raw), visibility: "PRIVATE", status: "DRAFT" });
}
