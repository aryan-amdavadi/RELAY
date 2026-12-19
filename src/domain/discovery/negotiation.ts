import { z } from "zod";
import { negotiate } from "../negotiation/negotiate";
import { policy, type Status } from "../negotiation/contracts";
import { record } from "../negotiation/rounds";
import { offer } from "../pricing/contracts";

const studySchema = z.strictObject({
  input: offer,
  others: z.array(offer).max(1000),
  stamp: z.string().min(1).max(200),
  entries: z.array(record).max(100),
  previous: offer.nullable().optional(),
  capacity: z.int().min(0).max(1_000_000).optional(),
});
const inputSchema = z.strictObject({
  expectedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  resolvedSource: z.strictObject({ id: z.uuid(), revision: z.int().min(1) }),
  study: studySchema,
  policy: z.unknown(),
  budget: z.strictObject({ maxEvaluations: z.int().min(0).max(32), usedEvaluations: z.int().min(0).max(32) }),
});
export type NegotiationDiscovery = {
  status: "completed" | "source-stale" | "budget-exhausted" | "invalid" | "cancelled";
  sourceRevision: number;
  evaluationsUsed: number;
  results: Record<Status, number>;
  confidential: true;
  summary: string;
};

/** Run existing Phase 12 analysis while keeping private terms, floors, weights and BATNA out of general findings. */
export function discoverNegotiation(
  raw: unknown,
  hash: (value: unknown) => string,
  stop: () => boolean = () => false,
): NegotiationDiscovery {
  const parsedInput = inputSchema.safeParse(raw);
  if (!parsedInput.success)
    return { status: "invalid", sourceRevision: 0, evaluationsUsed: 0, results: { FEASIBLE: 0, CONDITIONAL: 0, APPROVAL: 0, INFEASIBLE: 0, INSUFFICIENT: 0 }, confidential: true, summary: "Negotiation discovery input failed validation." };
  const input = parsedInput.data;
  const empty = { sourceRevision: input.resolvedSource.revision, evaluationsUsed: 0, results: { FEASIBLE: 0, CONDITIONAL: 0, APPROVAL: 0, INFEASIBLE: 0, INSUFFICIENT: 0 }, confidential: true as const };
  if (input.expectedSource.id !== input.resolvedSource.id || input.expectedSource.revision !== input.resolvedSource.revision)
    return { ...empty, status: "source-stale", summary: "The pinned private negotiation revision is no longer current." };
  const remaining = input.budget.maxEvaluations - input.budget.usedEvaluations;
  if (remaining <= 0) return { ...empty, status: "budget-exhausted", summary: "No parent negotiation-evaluation budget remains." };
  const parsedPolicy = policy.safeParse(input.policy);
  if (!parsedPolicy.success) return { ...empty, status: "invalid", summary: "Negotiation policy failed validation." };
  const bounded = policy.parse({
    ...parsedPolicy.data,
    budget: Math.min(parsedPolicy.data.budget, remaining),
    simulations: Math.min(parsedPolicy.data.simulations, remaining),
  });
  let analysis: ReturnType<typeof negotiate>;
  try {
    analysis = negotiate(input.study, bounded, hash, stop);
  } catch {
    return { ...empty, status: "invalid", summary: "The existing negotiation engine rejected the authorized study." };
  }
  const evaluationsUsed = analysis.scope.evaluated;
  if (evaluationsUsed > remaining || analysis.scope.simulations > remaining)
    return { ...empty, status: "budget-exhausted", summary: "The negotiation analysis exceeded the parent allowance; results were discarded." };
  if (analysis.scope.termination === "CANCELLED")
    return { ...empty, status: "cancelled", summary: "Negotiation analysis was cancelled; partial results were discarded." };
  const results = { FEASIBLE: 0, CONDITIONAL: 0, APPROVAL: 0, INFEASIBLE: 0, INSUFFICIENT: 0 };
  for (const row of analysis.rows) results[row.status] += 1;
  const status = analysis.scope.termination === "EXHAUSTED" ? "budget-exhausted" : "completed";
  return {
    ...empty,
    status,
    evaluationsUsed,
    results,
    summary: "Private negotiation analysis is advisory. This discovery summary excludes proposed terms, buyer limits, weights and fallback details; nothing is sent or accepted.",
  };
}
