import { z } from "zod";
import type { Intent } from "../intent/schemas";
import type { Buyer } from "../matching/contracts";
import { graph, task, unique, type Task } from "./model";
export const recipe = z.strictObject({
  steps: z
    .array(z.enum(["Personalize", "Inspect", "Package", "Transport"]))
    .max(4)
    .default([]),
  assembly: z.boolean().default(false),
  lidRatio: z.int().min(1).max(50).default(1),
  baseRatio: z.int().min(1).max(50).default(1),
  split: z.boolean().default(false),
  multipleArrivals: z.boolean().default(false),
  coordination: z.int().nonnegative().nullable().default(null),
  yieldBps: z.int().min(1).max(10000).default(10000),
});
export type Recipe = z.infer<typeof recipe>;
export function localDay(now: string, zone: string) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  return ["year", "month", "day"].map((k) => p.find((a) => a.type === k)!.value).join("-");
}
export function propose(
  intent: Pick<Intent, "revision" | "constraints">,
  b: Buyer,
  raw: unknown,
  day: string,
) {
  const r = recipe.parse(raw),
    tasks: Task[] = [];
  unique(r.steps);
  const location = [b.destination, ...b.additional].join(", ");
  const spec =
    [
      b.material,
      b.personalization,
      ...b.extra
        .filter(
          (e) =>
            !e.preference &&
            ["dimensions", "packaging", "color", "finishing", "printing"].includes(e.field),
        )
        .map((e) => e.value),
    ]
      .filter(Boolean)
      .join(" · ") || b.product;
  const step = (
    process: Task["process"],
    id: string,
    inputs: Task[],
    ratios: number[] = [],
    product = b.product,
  ) => {
    const t = task.parse({
      id,
      process,
      format: id + " " + product,
      product,
      unit: b.unit,
      location,
      spec,
      inputs: inputs.map((p, i) => ({
        from: p.id,
        format: p.format,
        unit: p.unit,
        ratio: ratios[i] ?? 1,
      })),
      split: r.split && process !== "Assemble",
      refs: [],
      yieldBps: process === "Manufacture" ? r.yieldBps : 10000,
    });
    tasks.push(t);
    return t;
  };
  let last = r.assembly
    ? step(
        "Assemble",
        "assembly",
        [step("Manufacture", "lid", [], [], "lid"), step("Manufacture", "base", [], [], "base")],
        [r.lidRatio, r.baseRatio],
      )
    : step(r.steps.length ? "Manufacture" : "Complete", "order", []);
  for (const s of r.steps) last = step(s, s.toLowerCase(), [last]);
  const coverage = intent.constraints.map((f) => {
    const required = !["preferred", "optional"].includes(f.priority);
    const mapped =
      f.confirmed &&
      f.priority !== "unknown" &&
      f.priority !== "excluded" &&
      [
        "category",
        "product",
        "quantity",
        "budget",
        "deadline",
        "destination",
        "material",
        "personalization",
      ].includes(f.field);
    const owner = mapped
      ? f.field === "personalization"
        ? tasks.find((t) => t.process === "Personalize" || t.process === "Complete")
        : last
      : undefined;
    if (owner) owner.refs.push(f.id);
    return { ref: f.id, field: f.field, task: owner?.id ?? null, required };
  });
  const deadline = b.arriveBy ? Math.round((Date.parse(b.arriveBy) - Date.parse(day)) / 86400000) : null;
  return graph.parse({
    schema: 1,
    revision: intent.revision,
    quantity: b.quantity,
    unit: b.unit,
    final: last.id,
    tasks,
    coverage,
    budget: b.totalCeilingMinor,
    operator: b.ceilingOperator,
    strict: b.strictDeadline,
    deadline: deadline === null || deadline > 365 ? null : Math.max(0, deadline),
    currency: b.currency,
    coordination: r.coordination,
    singleArrival: !r.multipleArrivals,
    optional: coverage.filter((f) => !f.required).map((f) => f.ref),
  });
}
