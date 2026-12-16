import { z } from "zod";
import { purposes, purposeAllowed, target } from "./planning";
import { coverage } from "./questions";
import type { Buyer, Check, Outcome } from "../matching/contracts";
export const options = z.strictObject({
  purpose: purposes.default("REQUEST_FOR_QUOTATION"),
  budget: z.boolean().default(false),
  city: z.boolean().default(false),
  deadline: z.boolean().default(false),
  specs: z.boolean().default(false),
  due: z.iso.date().nullable().default(null),
  edits: z
    .record(z.string().max(80), z.enum(["Standard", "Explain limitations", "Provide breakdown"]))
    .default({}),
});
export type Options = z.infer<typeof options>;
export const identity = z.strictObject({
  id: z.uuid(),
  revision: z.int().positive(),
  org: z.uuid(),
  target,
  publication: z.int().positive(),
  recipient: z.uuid(),
  created: z.iso.datetime(),
  approval: z.uuid(),
});
export function build(
  identityValue: z.infer<typeof identity>,
  config: Options,
  b: Buyer,
  checks: Check[],
  outcome: Outcome,
) {
  const subject = identity.parse(identityValue),
    settings = options.parse(config);
  const gaps = coverage(b, checks, subject.target.ref);
  if (!purposeAllowed(settings.purpose, outcome, gaps.open)) throw Error("Conflicting purpose");
  const asks = gaps.asks.map((a) => ({
    ...a,
    prompt:
      a.prompt +
      (!settings.edits[a.id] || settings.edits[a.id] === "Standard"
        ? ""
        : " " + settings.edits[a.id] + "."),
  }));
  return {
    ...subject,
    schema: 1 as const,
    channel: "INTERNAL_MARKETPLACE" as const,
    settings,
    responseSchema: 1 as const,
    attachments: [],
    cost: 0,
    asks,
    matrix: gaps.matrix,
    covered: gaps.covered,
    open: gaps.open,
    outcome,
    mandatory: checks.filter((k) => k.mandatory).map((k) => k.id),
  };
}
export type Plan = ReturnType<typeof build>;
