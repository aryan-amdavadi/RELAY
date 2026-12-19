import { z } from "zod";
import { capabilityId } from "./contracts";

const candidateSchema = z.strictObject({
  taskId: z.string().regex(/^[a-f0-9]{64}$/),
  capability: capabilityId,
  uncertaintyReduction: z.int().min(0).max(100),
  decisionImpact: z.int().min(0).max(100),
  successLikelihood: z.int().min(0).max(100),
  estimatedCost: z.int().min(1).max(256),
  permitted: z.boolean(),
  sourceCurrent: z.boolean(),
  dependenciesReady: z.boolean(),
  requiresApproval: z.boolean(),
  approvalGranted: z.boolean(),
});
const inputSchema = z.strictObject({ candidates: z.array(candidateSchema).max(100) });
export type NextTask = {
  taskId: string;
  capability: z.infer<typeof capabilityId>;
  expectedInformationValue: number;
  estimatedCost: number;
  priorityScore: number;
  eligible: boolean;
  blockedReason: "not-permitted" | "source-stale" | "dependency-blocked" | "approval-required" | null;
  requiresApproval: boolean;
  explanation: string;
};

export function prioritizeNextTasks(raw: unknown): NextTask[] {
  const input = inputSchema.parse(raw);
  const seen = new Map<string, (typeof input.candidates)[number]>();
  const items: NextTask[] = [];
  for (const candidate of input.candidates) {
    const prior = seen.get(candidate.taskId);
    if (prior) {
      if (JSON.stringify(prior) !== JSON.stringify(candidate)) throw new Error("Conflicting duplicate discovery task");
      continue;
    }
    seen.set(candidate.taskId, candidate);
    const blockedReason = !candidate.permitted
      ? "not-permitted"
      : !candidate.sourceCurrent
        ? "source-stale"
        : !candidate.dependenciesReady
          ? "dependency-blocked"
          : candidate.requiresApproval && !candidate.approvalGranted
            ? "approval-required"
            : null;
    const value = Math.floor(candidate.uncertaintyReduction * candidate.decisionImpact * candidate.successLikelihood / 10_000);
    const score = blockedReason ? 0 : Math.floor(value * 1000 / candidate.estimatedCost);
    items.push({
      taskId: candidate.taskId,
      capability: candidate.capability,
      expectedInformationValue: value,
      estimatedCost: candidate.estimatedCost,
      priorityScore: score,
      eligible: blockedReason === null,
      blockedReason,
      requiresApproval: candidate.requiresApproval,
      explanation: blockedReason
        ? "Not selected because " + blockedReason + "."
        : "Ranked by bounded uncertainty reduction, decision impact, success likelihood and estimated task cost.",
    });
  }
  return items.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.priorityScore - a.priorityScore || a.taskId.localeCompare(b.taskId));
}
