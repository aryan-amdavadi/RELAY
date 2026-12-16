import { z } from "zod";
import { registryVersion } from "../intelligence/concepts";
export const versions = { engine: 1, rules: 2, registry: registryVersion };
const text = z.string().trim().min(1).max(1000);
const amount = z.int().nonnegative();
const day = z.iso.date();
const instant = z.iso.datetime({ offset: true });
const time = z.union([day, instant]);
const support = z.enum(["YES", "NO", "CONDITIONAL", "DISPUTED"]).nullish();
export const clock = z.strictObject({
  asOf: instant,
  timeZone: text.refine((t) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: t });
      return true;
    } catch {
      return false;
    }
  }),
});
export type Clock = z.infer<typeof clock>;
const measure = z.strictObject({
  unit: text,
  values: z.array(z.number().positive()).min(1).max(3),
  tolerance: z.number().nonnegative().optional(),
});
export const buyer = z
  .strictObject({
    product: text,
    quantity: z.number().positive().max(Number.MAX_SAFE_INTEGER),
    unit: text,
    maximum: z.number().positive().optional(),
    range: z.enum(["ANY", "ALL"]).optional(),
    packSize: amount.positive().optional(),
    material: text.optional(),
    dimensions: measure.optional(),
    personalization: text.optional(),
    inHouseRequired: z.boolean().default(false),
    process: text.optional(),
    destination: text,
    additional: z.array(text).default([]),
    arriveBy: time.nullable(),
    strictDeadline: z.boolean().default(false),
    currency: text,
    totalCeilingMinor: amount.nullable(),
    ceilingOperator: z.enum(["LTE", "LT"]),
    perUnit: z.boolean().default(false),
    requiresVerifiedPersonalization: z.boolean().default(false),
    through: instant.optional(),
    preferredFinish: text.optional(),
    extra: z
      .array(z.strictObject({ field: text, value: text, preference: z.boolean(), excluded: z.boolean() }))
      .default([]),
  })
  .refine((b) => !b.maximum || b.maximum >= b.quantity);
export type Buyer = z.infer<typeof buyer>;
export const option = z.strictObject({
  product: text.nullable(),
  productSupport: support,
  minimum: z.number().nonnegative().nullish(),
  maximum: z.number().positive().nullish(),
  minOperator: z.enum(["GTE", "GT"]).default("GTE"),
  unit: text.nullish(),
  packMultiple: amount.positive().nullish(),
  materialSupport: support,
  dimensions: measure.optional(),
  personalizationSupport: support,
  personalizationScope: text.nullish(),
  execution: z.enum(["IN_HOUSE", "OUTSOURCED", "UNKNOWN"]).nullish(),
  conditions: z.string().optional(),
  destinationServed: support,
  otherStops: z.array(support).default([]),
  remainingForWindow: amount.nullish(),
  // Capacity supplied by a normalized adapter is already in buyer units.
  capacityUnit: text.optional(),
  capacityCurrent: z.boolean().default(false),
  lowerEstimate: z.boolean().optional(),
  pool: text.optional(),
  earliestArrival: time.nullish(),
  latestArrival: time.nullish(),
  priceCurrency: text.nullish(),
  finalOrderTotalMinor: amount.nullish(),
  priceBasisComplete: z.boolean().default(false),
  unitPrice: amount.optional(),
  floor: amount.optional(),
  verification: text.nullish(),
  validUntil: instant.optional(),
  finish: text.nullish(),
  fresh: text.default("CURRENT"),
  observed: instant.optional(),
  expiry: instant.nullish(),
  supported: z.array(text).default([]),
  excluded: z.array(text).default([]),
  workflow: z
    .array(
      z.strictObject({ id: text, requires: z.array(text), support, external: z.boolean().optional() }),
    )
    .max(100)
    .optional(),
});
export type Option = z.infer<typeof option>;
export const verdict = z.enum(["PASS", "FAIL", "UNKNOWN"]);
export type Verdict = z.infer<typeof verdict>;
export const outcomes = ["COMPATIBLE", "NEEDS_CONFIRMATION", "CONFLICT"] as const;
export type Outcome = (typeof outcomes)[number];
export const checkSchema = z.strictObject({
  id: text,
  line: amount,
  dimension: text,
  mandatory: z.boolean(),
  technical: z.boolean(),
  operator: text,
  expected: text,
  observed: text,
  verdict,
  reason: text,
  basis: text,
  reference: text,
  validUntil: instant.nullish(),
  condition: z.string().optional(),
});
export type Check = z.infer<typeof checkSchema>;
export function check(
  dimension: string,
  expected: string,
  observed: string,
  verdict: Verdict,
  reason: string,
  more: Partial<Check> = {},
): Check {
  return {
    id: dimension,
    line: 1,
    dimension,
    expected,
    observed: observed || "Unknown",
    verdict,
    reason,
    mandatory: true,
    technical: !["budget", "region", "delivery", "capacity", "joint"].includes(dimension),
    basis: "Published claim",
    operator: "is",
    reference: dimension,
    ...more,
  };
}
export function decide(checks: Check[]): Outcome {
  const hard = checks.filter((c) => c.mandatory);
  return hard.some((c) => c.verdict === "FAIL")
    ? "CONFLICT"
    : !hard.length || hard.some((c) => c.verdict !== "PASS")
      ? "NEEDS_CONFIRMATION"
      : "COMPATIBLE";
}
export const filters = z.strictObject({
  group: z.enum([...outcomes, "ALL"]).default("ALL"),
  dimension: text.optional(),
  region: text.optional(),
  capability: text.optional(),
  evidence: text.optional(),
  sort: z.enum(["decision", "name"]).default("decision"),
  saved: z.boolean().default(false),
});
export type Filters = z.infer<typeof filters>;
export const ref = z.string().regex(/^[0-9a-f]{64}$/);
export const request = z.strictObject({
  id: z.uuid(),
  revision: amount.positive(),
  version: amount.positive(),
  action: z.enum(["start", "read", "save", "remove", "compare", "history"]),
  limit: z.union([z.literal(50), z.literal(150), z.literal(500)]).default(50),
  filters: filters.prefault({}),
  cursor: z
    .string()
    .regex(/^\d{1,3}\.[a-f0-9]{64}$/)
    .optional(),
  run: z.uuid().optional(),
  refs: z.array(ref).max(3).default([]),
  state: ref.optional(),
});
export type Request = z.infer<typeof request>;
export const context = clock.extend({
  buyerCanRead: z.boolean(),
  confirmed: z.boolean(),
  marketplaceVisible: z.boolean(),
  suspended: z.boolean(),
  publicationCurrent: z.boolean(),
});
export function access(c: z.infer<typeof context>) {
  if (!c.buyerCanRead) return "DENIED";
  if (!c.confirmed) return "BLOCKED";
  if (!c.marketplaceVisible || c.suspended || !c.publicationCurrent) return "OMIT";
  return "ALLOW";
}
