import { z } from "zod";
const label = z.string().trim().min(1).max(140);
const instant = z.iso.datetime();
const positive = z.int().positive().max(2147483647);
export const supplierInput = z.strictObject({
  name: label,
  category: label,
  areas: z.array(label).min(1),
  optIn: z.boolean(),
  capability: z
    .strictObject({
      process: label,
      materials: z.array(label),
      min: positive,
      max: positive,
      unit: label,
      customization: z.array(label),
      region: label,
      lead: label,
      capacity: label,
      observed: instant,
      expires: instant,
    })
    .refine((c) => c.min <= c.max && c.observed < c.expires),
  evidence: z
    .strictObject({
      source: label,
      method: label,
      observed: instant,
      expires: instant,
      kind: z.enum([
        "SELF_DECLARED",
        "DOCUMENT_SUPPORTED",
        "HISTORICAL_FULFILLMENT",
        "DISPUTED",
        "UNKNOWN",
      ]),
      metadata: z.strictObject({ reference: label }),
    })
    .refine((e) => e.observed < e.expires),
});
export function evidenceAt(kind: string, observed: Date, expires: Date | null, now: Date) {
  if (observed > now) return "UNKNOWN";
  if (!expires || expires <= now) return "EXPIRED";
  return kind;
}
