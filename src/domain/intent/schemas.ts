import { z } from "zod";
import { keys } from "../procurement/categories";

export const sourceSchema = z
  .string()
  .max(4000, "Use at most 4,000 characters.")
  .refine((s) => s.trim().length > 0, "Describe what you need first.");
const positive = z.int().positive();
const key = z.enum(keys);
const evidence = z.strictObject({
  start: z.int().nonnegative(),
  end: positive,
  text: z.string().min(1),
});
const priority = z.enum(["mandatory", "preferred", "optional", "excluded", "unknown"]);
const verification = z.enum([
  "unreviewed",
  "confirmed",
  "needs clarification",
  "conflicting",
  "unknown",
]);
export const factSchema = z.strictObject({
  field: key,
  value: z.string().min(1).max(4000),
  evidence: z.array(evidence),
  method: z.enum(["explicit", "derived", "inferred", "user-provided", "user-corrected", "unknown"]),
  priority,
  operator: z.string(),
  unit: z.string(),
  explanation: z.string().optional(),
  money: z
    .strictObject({
      paise: positive,
      basis: z.enum(["total", "per unit"]),
      per: z.string(),
      basePaise: positive.optional(),
    })
    .optional(),
  count: z
    .strictObject({
      amount: z.number().positive().max(Number.MAX_SAFE_INTEGER),
      items: positive.optional(),
      packSize: positive.optional(),
      normalized: z.number().positive(),
      normalizedUnit: z.string(),
    })
    .optional(),
  date: z.iso.date().optional(),
});
export type Fact = z.infer<typeof factSchema>;
const field = z.strictObject({
  id: key,
  value: z.string(),
  original: z.string(),
  method: factSchema.shape.method,
  verification,
  needsConfirmation: z.boolean(),
  facts: z.array(factSchema),
});
const conflict = z.strictObject({
  severity: z.enum(["blocking", "potential", "information"]),
  fields: z.array(key),
  evidence: z.array(evidence),
  reason: z.string(),
  resolution: z.string(),
});
export type Conflict = z.infer<typeof conflict>;
const question = z.strictObject({
  field: key,
  prompt: z.string(),
  required: z.boolean(),
  kind: z.enum(["text", "numeric", "currency", "date", "single", "multiple", "yes/no"]),
  choices: z.array(z.string()),
});
export type Question = z.infer<typeof question>;
export const inputSchema = z.strictObject({
  id: z.string().min(1),
  text: sourceSchema,
  now: z.iso.datetime(),
});
export type Input = z.infer<typeof inputSchema>;
export const intentSchema = z.strictObject({
  id: z.string().min(1),
  revision: positive,
  original: sourceSchema,
  normalized: z.string(),
  languages: z.array(z.string()),
  created: z.iso.datetime(),
  updated: z.iso.datetime(),
  fields: z.record(key, field),
  corrections: z.partialRecord(key, z.string().max(300)),
  deferred: z.array(key),
  confirmed: z.boolean(),
  constraints: z.array(factSchema.extend({ id: z.string(), confirmed: z.boolean() })),
  missing: z.array(key),
  ambiguities: z.array(z.strictObject({ field: key, prompt: z.string() })),
  conflicts: z.array(conflict),
  questions: z.array(question).max(3),
  privacy: z.array(z.string()),
  applicable: z.array(key),
  captured: z.int().nonnegative(),
  ready: z.boolean(),
});
export type Intent = z.infer<typeof intentSchema>;
