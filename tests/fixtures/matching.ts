import { z } from "zod";
import data from "./matching.json";
import { access, buyer, context, option, outcomes, verdict } from "../../src/domain/matching/contracts";
import { evaluate } from "../../src/domain/matching/engine";
const entries = z
  .array(
    z.strictObject({
      id: z.string().regex(/^M\d\d$/),
      description: z.string(),
      changes: z.strictObject({
        buyer: z.strictObject(buyer.shape).partial().optional(),
        supplier: option.partial().optional(),
        context: context.partial().optional(),
      }),
      expect: z.strictObject({
        outcome: z.enum([...outcomes, "BLOCKED", "OMIT", "DENIED"]),
        nonPass: z.record(z.string(), verdict).optional(),
      }),
    }),
  )
  .length(36);
entries.parse(data.cases);
export const examples = data.cases;
export function inputs(changes: (typeof examples)[number]["changes"]) {
  const c = context.parse({ ...data.base.context, ...changes.context });
  const b = buyer.parse({ ...data.base.buyer, ...changes.buyer });
  const o = option.parse({
    ...data.base.supplier,
    ...changes.supplier,
    productSupport:
      changes.supplier?.product && changes.supplier.product !== data.base.buyer.product ? "NO" : "YES",
  });
  return { c, b, o };
}
export function runCase(changes: (typeof examples)[number]["changes"]) {
  const { c, b, o } = inputs(changes);
  const a = access(c);
  return a === "ALLOW"
    ? evaluate(b, o, { asOf: c.asOf, timeZone: c.timeZone })
    : { outcome: a, checks: [] };
}
