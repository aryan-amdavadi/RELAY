import { z } from "zod";
import { change, digest, issue, policy, source, result } from "./contracts";
import { minor } from "../pricing/contracts";
export const answer = z
  .strictObject({
    state: z.enum([
      "reported-assent",
      "changed",
      "conditional",
      "clarification",
      "rejected",
      "withdrawn",
      "expired",
      "ambiguous",
    ]),
    terms: change.default({}),
    accepted: z.array(issue).max(10).default([]),
    rejected: z.array(issue).max(10).default([]),
    requires: z.array(issue).max(10).default([]),
    until: z.iso.date().optional(),
  })
  .refine(
    (a) =>
      (a.state !== "changed" || Object.keys(a.terms).length > 0) &&
      [a.accepted, a.rejected, a.requires].every((b) => new Set(b).size === b.length),
  );
export type Answer = z.infer<typeof answer>;
export const action = z.enum(["save", "response", "approval", "draft", "handoff", "cancel", "close"]);
export const record = z
  .strictObject({
    schema: z.literal(1),
    source,
    config: policy,
    action,
    parent: minor,
    selected: z.array(digest).max(3),
    choice: digest.optional(),
    proposal: change.optional(),
    answer: answer.optional(),
    signature: digest,
    results: z.array(result).max(24),
    conceded: minor.max(10),
    preview: digest.optional(),
  })
  .refine(
    (r) =>
      (r.action === "response") === !!r.answer &&
      (!["approval", "response", "handoff"].includes(r.action) || (!!r.choice && !!r.proposal)),
  );
export type Entry = z.infer<typeof record>;
export function summary(entries: Entry[]) {
  const rounds = entries.filter((r) => r.action === "response");
  return {
    rounds: rounds.length,
    spent: rounds.reduce((n, r) => n + r.conceded, 0),
    closed: entries.some((r) => r.action === "close"),
    pending: rounds.at(-1)?.answer,
  };
}
