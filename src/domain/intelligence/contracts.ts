import { z } from "zod";
import { keys } from "../procurement/categories";

export const tasks = [
  "COMPILE_INTENT",
  "COMPILE_CAPABILITY",
  "EXPLAIN_AMBIGUITY",
  "GENERATE_CLARIFICATIONS",
  "NORMALIZE_CONCEPTS",
  "SUGGEST_REQUIREMENT_REFINEMENTS",
  "SUGGEST_CAPABILITY_REFINEMENTS",
  "GENERATE_EMBEDDINGS",
] as const;
export type Task = (typeof tasks)[number];
export const supply = [
  "products",
  "services",
  "process",
  "machinery",
  "materials",
  "specification",
  "min",
  "max",
  "capacity",
  "customization",
  "personalization",
  "lead",
  "regions",
  "outsourced",
  "exclusions",
  "conditions",
] as const;
export const fieldsFor = (task: Task): readonly string[] =>
  task === "NORMALIZE_CONCEPTS" ? ["concept"] : task.includes("CAPABILITY") ? supply : keys;
export const limits = (task: Task) => ({
  chars: task === "GENERATE_EMBEDDINGS" ? 512 : 4000,
  timeout: task.startsWith("COMPILE") ? 12000 : 7000,
  claims: task.startsWith("COMPILE") ? 24 : 8,
});
export const request = z
  .strictObject({
    version: z.literal(1),
    task: z.enum(tasks),
    source: z
      .string()
      .min(1)
      .max(4000)
      .refine((s) => !!s.trim()),
  })
  .refine((r) => r.source.length <= limits(r.task).chars);
export type Input = z.infer<typeof request>;
const value = z
  .string()
  .min(1)
  .max(320)
  .refine((s) => !!s.trim() && !/[<>]|https?:|javascript:|\p{Cc}/iu.test(s));
export const claim = z.strictObject({
  field: z.enum([...keys, ...supply, "concept"]),
  value,
  quote: value,
  start: z.int().min(0).max(3999),
  end: z.int().positive().max(4000),
});
export type Claim = z.infer<typeof claim>;
export function response(task: Task) {
  return z
    .strictObject({ version: z.literal(1), claims: z.array(claim).max(limits(task).claims) })
    .refine(
      (r) => task !== "GENERATE_EMBEDDINGS" && r.claims.every((c) => fieldsFor(task).includes(c.field)),
    );
}
export const vector = z.strictObject({
  version: z.literal(1),
  values: z.array(z.number().finite()).min(2).max(4096),
});
