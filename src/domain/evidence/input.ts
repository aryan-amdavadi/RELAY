import { z } from "zod";
import { label, note } from "../suppliers/profile";
export const kinds = [
  "Supplier declaration",
  "Product sample",
  "Machinery photograph",
  "Capability document",
  "Technical specification",
  "Inspection report",
  "Certification document",
  "Historical fulfillment record",
  "Independent assessment",
] as const;
export const record = z
  .strictObject({
    capability: z.uuid(),
    type: z.enum(kinds),
    description: label,
    issuer: note,
    source: label,
    scope: label,
    observed: z.iso.date(),
    expires: z.iso.date(),
    machine: z.union([z.literal(""), z.uuid()]).default(""),
  })
  .refine((r) => r.observed < r.expires);
