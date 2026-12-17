import { declaration } from "../coalition/model";
import { quote } from "./quote";
import { z } from "zod";
import type { Preview } from "./disclosure";
import type { Kind } from "./questions";
export const states = [
  "CONFIRMED_BY_SUPPLIER",
  "CONDITIONAL",
  "UNSUPPORTED",
  "UNKNOWN",
  "DECLINED_TO_ANSWER",
  "NOT_APPLICABLE",
] as const;
export const plain = z.string().trim().max(600);
const answer = z
  .strictObject({
    id: z.string().min(1).max(100),
    state: z.enum(states),
    value: z.string().trim().max(300).default(""),
    condition: plain.default(""),
    evidence: z.enum(["", "Published option"]).default(""),
  })
  .refine((a) => a.state !== "CONDITIONAL" || !!a.condition);
export const response = z.strictObject({
  declaration: declaration.optional(),
  quote: quote.optional(),
  answers: z.array(answer).max(24),
  limitations: plain.default(""),
  validThrough: z.iso.date().nullable().default(null),
});
export type Reply = z.infer<typeof response>;
export type Answer = Reply["answers"][number];
const integer = z
  .string()
  .regex(/^(0|[1-9]\d{0,15})$/)
  .transform(Number)
  .pipe(z.int().nonnegative());
const types: Record<Kind, z.ZodType> = {
  BOOLEAN: z.enum(["yes", "no"]),
  TEXT: plain.min(1),
  SPECIFICATION: plain.min(1),
  INTEGER: integer,
  MONEY: integer,
  QUANTITY: integer,
  DURATION: integer,
  DATE: z.iso.date(),
  ENUM: z.enum(["in-house", "outsourced"]),
  DECIMAL: z
    .string()
    .regex(/^\d{1,9}(\.\d{1,3})?$/)
    .transform(Number),
  DATE_RANGE: z
    .string()
    .transform((s) => s.split("/"))
    .pipe(z.tuple([z.iso.date(), z.iso.date()]).refine(([a, b]) => a <= b)),
};
export function validate(v: Preview, r: Reply) {
  if (new Set(r.answers.map((a) => a.id)).size !== r.answers.length) return false;
  return r.answers.every((a) => {
    const q = v.questions.find((q) => q.id === a.id);
    return (
      q &&
      (["CONFIRMED_BY_SUPPLIER", "CONDITIONAL"].includes(a.state)
        ? types[q.kind].safeParse(a.value).success
        : !a.value)
    );
  });
}
export function normalize(a: Answer, k: Kind) {
  return a.value ? types[k].parse(a.value) : null;
}
