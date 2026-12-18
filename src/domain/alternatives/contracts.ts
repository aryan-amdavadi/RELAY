import { z } from "zod";
import { label, units, type Graph, type Option, type Part } from "../coalition/model";
import type { Scenario } from "../simulation/model";
export const engine = "finder-1";
export const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const reference = z.strictObject({ id: z.uuid(), head: units, simulation: units.optional() });
export const categories = [
  "supplier",
  "allocation",
  "coalition",
  "schedule",
  "transport",
  "material",
  "component",
  "process",
  "specification",
] as const;
export const category = z.enum(categories);
export type Category = z.infer<typeof category>;
export const objectives = [
  "cost",
  "delivery",
  "change",
  "exposure",
  "suppliers",
  "transfers",
  "robustness",
  "preferred",
] as const;
export const weights = z
  .strictObject(
    Object.fromEntries(objectives.map((k) => [k, z.int().min(0).max(100)])) as Record<
      (typeof objectives)[number],
      z.ZodInt
    >,
  )
  .refine((w) => Object.values(w).some(Boolean));
export const balanced = {
  cost: 30,
  delivery: 30,
  change: 10,
  exposure: 10,
  suppliers: 5,
  transfers: 5,
  robustness: 5,
  preferred: 5,
};
export const status = z.enum(["FEASIBLE", "CONDITIONAL", "APPROVAL", "REJECTED"]);
export type Status = z.infer<typeof status>;
export const settings = z
  .strictObject({
    schema: z.literal(1).default(1),
    engine: z.literal(engine).default(engine),
    categories: z
      .array(category)
      .min(1)
      .max(9)
      .default([...categories]),
    exclude: z.array(label).max(50).default([]),
    preferred: label.optional(),
    certifications: z.array(label).max(8).default([]),
    maxSuppliers: units.max(20).default(10),
    depth: units.max(12).default(3),
    limit: units.max(32).default(16),
    budget: units.max(256).default(64),
    weights: weights.default(balanced),
    extension: z.int().min(0).max(30).default(0),
    seed: z.int().positive().max(4294967295).optional(),
  })
  .refine(
    (x) =>
      [x.categories, x.exclude, x.certifications].every((a) => new Set(a).size === a.length) &&
      (!x.preferred || !x.exclude.includes(x.preferred)) &&
      (!x.extension || x.categories.includes("specification")),
  );
export type Settings = z.infer<typeof settings>;
export type Study = {
  graph: Graph;
  parts: Part[];
  options: Option[];
  day: string;
  zone: string;
  scope: string;
  asOf: string;
  stamp: string;
  cases: Scenario[];
  truncated: boolean;
};
export const coverage = z.strictObject({
  considered: z.int().nonnegative(),
  evaluated: z.int().nonnegative(),
  retained: z.int().nonnegative(),
  simulations: z.int().nonnegative(),
  termination: z.enum(["EXHAUSTIVE", "BOUNDED", "EXHAUSTED", "CANCELLED"]),
});
export const resultRef = z
  .strictObject({ key: hash, status, score: z.number().finite().min(0).max(100).nullable() })
  .refine((x) => x.status === "FEASIBLE" || x.score === null);
