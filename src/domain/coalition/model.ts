import { z } from "zod";
import { proposal as variant } from "../alternatives/substitution";
import { quote } from "../scout/quote";
import { minor } from "../pricing/contracts";
export const policy = 1;
export const label = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^<>\u202A-\u202E]+$/);
export const units = z.int().positive().max(1000000);
export const days = z.int().min(0).max(365);
export const interval = z.tuple([days, days]).refine(([a, b]) => a <= b);
export const processType = z.enum([
  "Complete",
  "Manufacture",
  "Personalize",
  "Inspect",
  "Package",
  "Transport",
  "Assemble",
]);
const port = z.strictObject({ from: label, format: label, unit: label, ratio: units });
export const task = z.strictObject({
  id: label,
  process: processType,
  product: label,
  format: label,
  unit: label,
  location: label,
  spec: label,
  inputs: z.array(port).max(6),
  split: z.boolean(),
  refs: z.array(label).max(100),
  yieldBps: z.int().min(1).max(10000).default(10000),
});
export const graph = z.strictObject({
  schema: z.literal(1),
  revision: units,
  quantity: units,
  unit: label,
  final: label,
  tasks: z.array(task).min(1).max(10),
  coverage: z
    .array(z.strictObject({ ref: label, field: label, task: label.nullable(), required: z.boolean() }))
    .max(100),
  budget: minor.nullable(),
  operator: z.enum(["LT", "LTE"]),
  deadline: days.nullable(),
  strict: z.boolean(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  coordination: minor.nullable(),
  singleArrival: z.boolean(),
  optional: z.array(label).max(100).default([]),
});
const flag = z.boolean().nullable().default(null);
export const declaration = z.strictObject({
  alternates: z.array(variant).max(6).optional(),
  facility: label.nullable().default(null),
  resource: label.nullable().default(null),
  capacity: units.nullable().default(null),
  minimum: units.nullable().default(null),
  maximum: units.nullable().default(null),
  lot: units.nullable().default(null),
  fits: flag,
  accepts: flag,
  parallel: flag,
  split: flag,
  quality: flag,
  duration: interval.nullable().default(null),
  setup: days.nullable().default(null),
  calendar: z.array(days).min(1).max(366).nullable().default(null),
  handoff: z
    .strictObject({
      owner: label,
      acceptance: label,
      packaging: label,
      days: interval.nullable(),
      amount: minor.nullable(),
      route: flag,
    })
    .nullable()
    .default(null),
  arrival: interval.nullable().default(null),
  yieldBps: z.int().min(1).max(10000).nullable().default(null),
});
export const option = z.strictObject({
  id: label,
  supplier: label,
  name: label,
  task: label,
  publication: label,
  source: label.nullable(),
  scope: label,
  active: z.boolean(),
  fresh: z.boolean(),
  participation: z.enum(["not requested", "requested", "declared", "declined", "withdrawn"]),
  unit: label,
  format: label,
  spec: label,
  process: processType,
  product: label,
  location: label,
  terms: declaration,
  quote: quote.nullable(),
  quantity: units.nullable(),
  tierPermission: z.boolean().default(false),
  validThrough: z.iso.date().nullable().default(null),
  conditional: z.boolean().default(false),
});
export const fee = z.strictObject({
  identity: label,
  scope: label,
  amount: minor.nullable(),
  currency: label,
  source: label,
});
export const draft = z.strictObject({
  policy: z.literal(1),
  state: z.enum(["draft", "reviewed", "superseded", "archived"]),
  graph,
  scope: label,
  asOf: z.iso.datetime({ offset: true }),
  revision: units,
});
export type Graph = z.infer<typeof graph>;
export type Task = z.infer<typeof task>;
export type Option = z.infer<typeof option>;
export type Terms = z.infer<typeof declaration>;
export type Fee = z.infer<typeof fee>;
export type Part = { candidate: Option; count: number };
export type Issue = { kind: "conflict" | "unresolved"; reason: string; at: string };
export function problem(at: string, reason: string, hard = false): Issue {
  return { kind: hard ? "conflict" : "unresolved", reason, at };
}
export function required(output: number, ratio: number, yieldBps: number) {
  const y = BigInt(z.int().min(1).max(10000).parse(yieldBps));
  return units.parse(
    Number((BigInt(units.parse(output)) * BigInt(units.parse(ratio)) * 10000n + y - 1n) / y),
  );
}
export function unique(ids: string[]) {
  if (new Set(ids).size !== ids.length) throw Error("Duplicate reference");
}
