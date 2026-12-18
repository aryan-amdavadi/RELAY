import { z } from "zod";
import { minor } from "../pricing/contracts";
export const engine = "negotiation-1";
export const id = z.int().positive();
export const digest = z.string().regex(/^[0-9a-f]{64}$/);
export const source = z
  .strictObject({
    brief: z.uuid(),
    inquiry: z.uuid(),
    number: id,
    revision: id,
    plan: id.optional(),
    simulation: id.optional(),
    alternative: id.optional(),
  })
  .refine((x) => !!x.plan || (!x.simulation && !x.alternative));
export type Source = z.infer<typeof source>;
export const issue = z.enum([
  "unit",
  "quantity",
  "deposit",
  "days",
  "shift",
  "freight",
  "tooling",
  "packaging",
  "inspection",
  "warranty",
]);
export type Issue = z.infer<typeof issue>;
const period = minor.max(365);
export const change = z
  .strictObject({
    unit: minor,
    quantity: id.max(1000000),
    deposit: minor,
    days: period,
    shift: z.int().min(-30).max(30),
    freight: z.literal(true),
    tooling: z.literal(true),
    packaging: z.literal(true),
    inspection: z.literal(true),
    warranty: id.max(3650),
  })
  .partial();
export type Change = z.infer<typeof change>;
export const axes = ["cost", "cash", "timing", "delivery", "risk", "burden", "change"] as const;
export type Vector = Record<(typeof axes)[number], number>;
export const balanced: Vector = {
  cost: 35,
  cash: 15,
  timing: 10,
  delivery: 15,
  risk: 10,
  burden: 10,
  change: 5,
};
export const weights = z
  .strictObject(
    Object.fromEntries(axes.map((k) => [k, minor.max(100)])) as Record<keyof Vector, z.ZodInt>,
  )
  .refine((x) => Object.values(x).some(Boolean));
const set = z
  .array(issue)
  .max(10)
  .refine((a) => new Set(a).size === a.length);
export const policy = z
  .strictObject({
    schema: z.literal(1).default(1),
    engine: z.literal(engine).default(engine),
    allow: set.default([]),
    approve: set.default([]),
    prohibit: set.default([]),
    request: change.default({}),
    maximum: minor.optional(),
    maxDeposit: minor.optional(),
    minimum: id.optional(),
    minDays: period.optional(),
    deadline: z.iso.date().optional(),
    certificate: z.boolean().default(false),
    floor: minor.optional(),
    rateBps: minor.max(10000).optional(),
    weights: weights.default(balanced),
    budget: id.max(128).default(48),
    limit: id.max(24).default(12),
    depth: id.max(6).default(3),
    simulations: minor.max(128).default(32),
    rounds: id.max(20).default(5),
    concessions: minor.max(20).default(0),
    tolerance: minor.max(10).default(3),
    seed: id.max(4294967295).optional(),
  })
  .refine(
    (p) =>
      p.allow.every((k) => !p.prohibit.includes(k)) &&
      p.approve.every((k) => p.allow.includes(k)) &&
      Object.keys(p.request).every((k) => p.allow.includes(issue.parse(k))) &&
      (p.request.deposit ?? 0) <= (p.maxDeposit ?? Infinity) &&
      (p.request.quantity ?? Infinity) >= (p.minimum ?? 1) &&
      (p.request.days ?? Infinity) >= (p.minDays ?? 0) &&
      p.request.shift !== 0,
  );
export type Policy = z.infer<typeof policy>;
export const status = z.enum(["FEASIBLE", "CONDITIONAL", "APPROVAL", "INFEASIBLE", "INSUFFICIENT"]);
export type Status = z.infer<typeof status>;
export const result = z
  .strictObject({ key: digest, status, score: z.number().min(0).max(100).nullable() })
  .refine((r) => r.status === "FEASIBLE" || r.score === null);
export const revision = z.strictObject({
  session: z.uuid(),
  parent: minor,
  request: z.uuid(),
  stamp: digest,
  config: policy,
  source,
  selected: z.array(digest).max(3),
});
