import { z } from "zod";
import type { Rule } from "./constraints";
const text = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^<>\u0000-\u001f\u202a-\u202e]+$/);
const checks = [
  "material",
  "geometry",
  "tolerance",
  "volume",
  "surface",
  "tooling",
  "throughput",
  "quality",
  "certification",
] as const;
export const proposal = z
  .strictObject({
    schema: z.literal(1),
    kind: z.enum(["material", "component", "process", "transport", "schedule"]),
    from: text,
    to: text,
    process: text,
    validThrough: z.iso.date(),
    restriction: text.optional(),
    approval: z.boolean(),
    attributes: z.partialRecord(z.enum(checks), z.boolean()),
    duration: z.int().min(0).max(365).optional(),
    departures: z.array(z.int().min(0).max(8784)).min(1).max(32).optional(),
    extra: z.int().nonnegative().nullable(),
  })
  .refine((v) => v.from !== v.to);
export type Variant = z.infer<typeof proposal>;
export function compatibility(
  v: Variant,
  original: string,
  process: string,
  day: string,
  verified = false,
): Rule[] {
  const rules: Rule[] = [];
  const hard = (reason: string) => rules.push({ kind: "hard", outcome: "fail", reason });
  const gap = (reason: string) => rules.push({ kind: "unknown", outcome: "unknown", reason });
  if (v.from !== original || v.process !== process)
    hard("No direct substitution for this specification and process");
  if (v.validThrough < day) gap("Expired equivalence evidence");
  if (v.restriction) gap("Restriction · " + v.restriction);
  for (const k of checks) {
    if (v.attributes[k] === false) hard(k + " incompatible");
    else if (
      v.attributes[k] !== true &&
      (v.kind === "process" || ["quality", "certification", "material"].includes(k))
    )
      gap(k + " needs confirmation");
  }
  if (!verified) gap("Independent equivalence evidence required");
  if (v.approval)
    rules.push({ kind: "conditional", outcome: "approval", reason: "Buyer review required" });
  if (!rules.length) rules.push({ kind: "hard", outcome: "pass", reason: "Verified direct equivalent" });
  return rules;
}
