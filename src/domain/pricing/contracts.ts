import { z } from "zod";
export const versions = { schema: 1, calculation: 1, comparison: 1 } as const;
export const minor = z.int().nonnegative();
const positive = z.int().positive();
const label = z.string().trim().min(1).max(100);
export const bases = ["PIECE", "PACK", "LINE", "BATCH", "DESTINATION", "ORDER"] as const;
export const treatments = [
  "EXTRA",
  "INCLUDED",
  "WAIVED",
  "OPTIONAL",
  "NOT_APPLICABLE",
  "UNRESOLVED",
  "DISCOUNT",
  "CASHBACK",
  "PENALTY",
  "ADVANCE",
  "REFUNDABLE",
] as const;
export const charge = z.strictObject({
  key: label,
  amount: z.union([minor, z.tuple([minor, minor.nullable()])]).nullable(),
  disposition: z.enum(treatments),
  basis: z.enum(bases).default("ORDER"),
  required: z.boolean().default(false),
  condition: z.string().max(300).default(""),
  rateBps: minor.nullable().default(null),
  taxBase: z.enum(["PRODUCT", "LINES"]).nullable().default(null),
  rounding: z.enum(["HALF_UP", "DOWN", "UP"]).nullable().default(null),
  wording: z.string().max(300).default(""),
});
export type Charge = z.infer<typeof charge>;
const instant = z.iso.datetime({ offset: true });
export const terms = z.strictObject({
  schema: z.literal(1),
  basis: z.enum(bases).default("PIECE"),
  packSize: positive.nullable().default(null),
  batchSize: positive.nullable().default(null),
  minimum: positive.nullable().default(null),
  tierMode: z.enum(["ALL", "GRADUATED"]).nullable().default(null),
  tiers: z
    .array(
      z.strictObject({
        from: positive,
        to: positive.nullable(),
        amount: minor,
        until: instant.optional(),
      }),
    )
    .max(30)
    .default([]),
  extras: z.array(charge).max(40).default([]),
  remainderIncluded: z.boolean().default(false),
  delivered: z.boolean().default(false),
  start: instant.nullable().default(null),
  end: instant.nullable().default(null),
  timezone: z.enum(["UTC", "Asia/Kolkata"]).nullable().default(null),
  originals: z.record(z.string().max(40), z.string().max(60)).default({}),
});
export type Terms = z.infer<typeof terms>;
const verdict = z.enum(["PASS", "UNKNOWN", "FAIL"]);
export const offer = z.strictObject({
  now: instant,
  access: z.boolean(),
  visible: z.boolean(),
  withdrawn: z.boolean(),
  superseded: z.boolean(),
  sameRevision: z.boolean(),
  scopeMatches: z.boolean(),
  scope: label,
  product: z.string().min(1).max(300),
  unit: label,
  destinations: z.array(label).min(1).max(25),
  buyerQuantity: positive,
  quoteQuantity: positive,
  buyerCurrency: label,
  currency: z.string().regex(/^[A-Z]{3}$/),
  budgetMinor: minor.nullable(),
  budgetRequired: z.boolean().default(true),
  budgetOperator: z.enum(["LT", "LTE"]),
  unitMinor: minor.nullable(),
  baseMinor: minor.nullable().default(null),
  statedTotalMinor: minor.nullable(),
  technical: verdict,
  availability: verdict.default("UNKNOWN"),
  region: verdict.default("UNKNOWN"),
  arrivalBy: z.iso.date().nullable(),
  strictArrival: z.boolean().default(false),
  arrivalWindow: z.tuple([z.iso.date(), z.iso.date()]).nullable(),
  openCondition: z.boolean(),
  responseEnd: z.iso.date().nullable().default(null),
  expiry: z.iso.date().nullable().default(null),
  terms,
  selected: z.array(label).max(40).default([]),
  requiredExtras: z.array(label).max(40).default([]),
});
export type Offer = z.infer<typeof offer>;
export const access = (x: Pick<Offer, "access" | "visible">) =>
  !x.access ? "DENY" : !x.visible ? "OMIT" : null;
