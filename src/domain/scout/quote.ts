import { terms } from "../pricing/contracts";
import { z } from "zod";
import { breakdown } from "./disclosure";
const money = z.int().nonnegative().nullable().default(null);
const days = z.int().nonnegative().max(3650).nullable().default(null);
const included = z.enum(["YES", "NO", "UNKNOWN"]).default("UNKNOWN");
export const quote = z.strictObject({
  terms: terms.optional(),
  line: z.string().trim().min(1).max(200),
  quantity: z.number().positive().max(1e9),
  unit: z.string().trim().min(1).max(40),
  currency: z.string().regex(/^[A-Z]{3}$/),
  unitPrice: money,
  base: money,
  setup: money,
  customization: money,
  packaging: money,
  tax: money,
  shipping: money,
  other: money,
  optional: money,
  total: money,
  taxIncluded: included,
  shippingIncluded: included,
  production: days,
  transit: days,
  earliest: z.iso.date().nullable().default(null),
  latest: z.iso.date().nullable().default(null),
  validUntil: z.iso.date().nullable().default(null),
  conditions: z.string().trim().max(500).default(""),
  exclusions: z.string().trim().max(500).default(""),
});
export type Quote = z.infer<typeof quote>;
export function arithmetic(q: Quote, date: string) {
  if (q.terms)
    return {
      issues: [] as string[],
      missing: [],
      expired: !!q.validUntil && q.validUntil < date,
      complete: false,
      calculated: null,
    };
  const issues: string[] = [],
    missing = breakdown.filter((k) => q[k] === null);
  const sum = breakdown.reduce((s, k) => s + (q[k] ?? 0), 0);
  if (!Number.isSafeInteger(sum)) issues.push("Unsafe total");
  if (q.unitPrice !== null && q.base !== null && q.unitPrice * q.quantity !== q.base)
    issues.push("Check unit price and base");
  if (
    q.total !== null &&
    (sum > q.total ||
      (!missing.length && q.taxIncluded === "YES" && q.shippingIncluded === "YES" && sum !== q.total))
  )
    issues.push("Check mandatory charge total");
  if (q.earliest && q.latest && q.earliest > q.latest) issues.push("Arrival dates reversed");
  const expired = !!q.validUntil && q.validUntil < date;
  const complete =
    !q.terms &&
    !issues.length &&
    !missing.length &&
    !expired &&
    !!q.validUntil &&
    q.total !== null &&
    q.taxIncluded === "YES" &&
    q.shippingIncluded === "YES" &&
    !q.conditions &&
    !q.exclusions;
  return {
    issues,
    missing,
    expired,
    complete,
    calculated: !missing.length && Number.isSafeInteger(sum) ? sum : null,
  };
}
