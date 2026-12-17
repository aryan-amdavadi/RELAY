import { z } from "zod";
import { minor } from "../pricing/contracts";
import { units, unique } from "../coalition/model";
export const version = {
  schema: 1,
  engine: "events-1",
  comparison: "bounds-1",
  rounding: "minor-1",
  quantiles: "nearest-rank-1",
} as const;
export const ref = z.string().regex(/^[A-Za-z0-9_.-]{1,80}$/);
export const horizon = 24 * 366;
export const hours = z.int().min(0).max(horizon);
export const window = z.tuple([hours, hours]).refine(([a, b]) => a < b);
export const range = z.tuple([minor, minor.nullable()]).refine(([a, b]) => b === null || a <= b);
const check = z.enum(["PASS", "FAIL", "UNKNOWN"]);
export type Check = z.infer<typeof check>;
export const task = z
  .strictObject({
    id: ref,
    stage: ref,
    rank: z.int().nonnegative().default(0),
    kind: z
      .enum([
        "work",
        "transfer",
        "milestone",
        "delivery",
        "inspection",
        "rework",
        "assembly",
        "hold",
        "loading",
      ])
      .default("work"),
    after: z.array(ref).max(32).default([]),
    resource: ref.nullable(),
    facility: ref.nullable().default(null),
    release: hours.default(0),
    setup: hours.default(0),
    duration: hours.nullable(),
    maximum: hours.nullable().optional(),
    windows: z
      .array(window)
      .max(366)
      .default([[0, horizon]]),
    closed: z.array(window).max(64).default([]),
    policy: z.enum(["continuous", "resume", "restart", "unknown"]).default("continuous"),
    pickup: hours.positive().nullable().default(null),
    departures: z.array(hours).max(366).optional(),
    units: units,
    unit: z.string().trim().min(1).max(200).default("pieces"),
    destination: ref.optional(),
    acceptance: check.default("PASS"),
    inputs: z
      .array(
        z.strictObject({ from: ref, count: units, component: ref.optional(), ratio: units.optional() }),
      )
      .max(32)
      .default([]),
    reject: minor.default(0),
    recover: minor.default(0),
    reworkCap: minor.default(0),
    yieldBps: z.int().positive().max(10000).default(10000),
    source: ref.default("review"),
  })
  .refine(
    (t) =>
      (t.maximum == null || (t.duration !== null && t.maximum >= t.duration)) &&
      t.reject <= t.units &&
      t.recover <= Math.min(t.reject, t.reworkCap),
  );
export const charge = z.strictObject({
  id: ref,
  source: ref,
  bounds: range,
  included: z.boolean().default(false),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("INR"),
  advance: minor.nullable().default(null),
  refundable: minor.nullable().default(null),
});
const op = z.enum(["LTE", "LT"]);
export const model = z.strictObject({
  start: z.iso.datetime({ offset: true }),
  zone: z
    .string()
    .max(64)
    .refine((v) => {
      try {
        return (v === "UTC" || v.includes("/")) && !!new Intl.DateTimeFormat("en", { timeZone: v });
      } catch {
        return false;
      }
    }),
  precision: z.enum(["day", "hour"]).default("hour"),
  sourceSearch: z.string().max(120),
  demand: units,
  unit: z.string().trim().min(1).max(200).default("pieces"),
  singleArrival: z.boolean().default(true),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default("INR"),
  deadlineH: hours.nullable(),
  deadlineOp: op,
  ceilingPaise: minor.nullable(),
  budgetOp: op,
  tasks: z.array(task).min(1).max(100),
  charges: z.array(charge).max(128),
  issues: z
    .array(z.strictObject({ reason: z.string().max(240), check }))
    .max(512)
    .default([]),
});
export const change = z.strictObject({
  task: ref,
  delay: hours.default(0),
  extra: hours.default(0),
  assume: hours.optional(),
  pickup: hours.positive().optional(),
  outage: window.optional(),
  target: z.enum(["task", "resource", "facility"]).default("task"),
});
export const scenario = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[\p{L}\p{N} ._-]+$/u)
    .default("Review"),
  weight: z.int().positive().max(1000000).default(1),
  changes: z.array(change).max(16).default([]),
  added: range.default([0, 0]),
  reject: minor.default(0),
});
export const controls = z.strictObject({
  eventLimit: z.int().positive().max(2000).default(1000),
  traceLimit: z.int().nonnegative().max(256).default(128),
  until: hours.default(horizon),
});
export type Model = z.infer<typeof model>;
export type Task = z.infer<typeof task>;
export type Scenario = z.infer<typeof scenario>;
export type Bounds = z.infer<typeof range>;
export function canonical(m: Model, s: Scenario) {
  unique(m.tasks.map((t) => t.id));
  unique(s.changes.map((c) => c.task));
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  return {
    version,
    source: {
      ...m,
      start: new Date(m.start).toISOString(),
      tasks: m.tasks
        .map((t) => ({
          ...t,
          after: [...t.after].sort(),
          windows: [...t.windows].sort(),
          closed: [...t.closed].sort(),
          inputs: [...t.inputs].sort((a, b) => a.from.localeCompare(b.from)),
        }))
        .sort(byId),
      charges: [...m.charges].sort(byId),
    },
    scenario: { ...s, changes: [...s.changes].sort((a, b) => a.task.localeCompare(b.task)) },
  };
}
