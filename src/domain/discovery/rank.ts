import { z } from "zod";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const weights = z.strictObject({ cost: z.int().min(0).max(100), delivery: z.int().min(0).max(100), evidence: z.int().min(0).max(100), risk: z.int().min(0).max(100) }).refine((w) => Object.values(w).some((v) => v > 0));
const inputSchema = z.strictObject({
  reference: z.strictObject({ maxCostPaise: z.int().min(1).max(Number.MAX_SAFE_INTEGER), maxDeliveryDays: z.int().min(1).max(3650) }),
  weights,
  candidates: z.array(z.strictObject({
    id: digest,
    status: z.enum(["feasible", "conditional", "infeasible", "unknown"]),
    mandatoryEvidenceComplete: z.boolean(),
    costPaise: z.int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
    deliveryDays: z.int().min(0).max(3650).nullable(),
    evidenceScore: z.int().min(0).max(100),
    riskScore: z.int().min(0).max(100),
  })).max(100),
});

export type OpportunityRanking = {
  id: string;
  eligible: boolean;
  reason: "ranked" | "not-feasible" | "mandatory-evidence-incomplete" | "missing-cost-or-delivery";
  scores: { cost: number; delivery: number; evidence: number; risk: number } | null;
  weightedScore: number | null;
  paretoFront: number | null;
  explanation: string;
};

/** Rank only feasible, evidence-complete opportunities; dimensions are normalized 0-100 desirability scores. */
export function rankOpportunities(raw: unknown): OpportunityRanking[] {
  const input = inputSchema.parse(raw);
  if (new Set(input.candidates.map((candidate) => candidate.id)).size !== input.candidates.length)
    throw new Error("Duplicate opportunity identity");
  const weightTotal = Object.values(input.weights).reduce((sum, value) => sum + value, 0);
  const ranked: OpportunityRanking[] = input.candidates.map((candidate) => {
    const reason: OpportunityRanking["reason"] = candidate.status !== "feasible"
      ? "not-feasible"
      : !candidate.mandatoryEvidenceComplete
        ? "mandatory-evidence-incomplete"
        : candidate.costPaise === null || candidate.deliveryDays === null
          ? "missing-cost-or-delivery"
          : "ranked";
    if (reason !== "ranked") return {
      id: candidate.id,
      eligible: false,
      reason,
      scores: null,
      weightedScore: null,
      paretoFront: null,
      explanation: reason === "not-feasible" ? "This opportunity is not confirmed feasible and is excluded from ranking."
        : reason === "mandatory-evidence-incomplete" ? "Mandatory evidence is incomplete; the opportunity is excluded from ranking."
          : "Cost or delivery is unknown; the opportunity is excluded from ranking.",
    };
    const cost = Math.max(0, Math.min(100, Math.floor((input.reference.maxCostPaise - candidate.costPaise!) * 100 / input.reference.maxCostPaise)));
    const delivery = Math.max(0, Math.min(100, Math.floor((input.reference.maxDeliveryDays - candidate.deliveryDays!) * 100 / input.reference.maxDeliveryDays)));
    const scores = { cost, delivery, evidence: candidate.evidenceScore, risk: 100 - candidate.riskScore };
    const weightedScore = Math.floor(Object.entries(input.weights).reduce((sum, [key, weight]) => sum + scores[key as keyof typeof scores] * weight, 0) / weightTotal);
    return { id: candidate.id, eligible: true, reason: "ranked", scores, weightedScore, paretoFront: null, explanation: "Ranked by buyer weights over bounded cost, delivery, evidence and risk scores." };
  });
  const eligible = ranked.filter((candidate) => candidate.eligible);
  let remaining = eligible;
  let front = 1;
  while (remaining.length > 0) {
    const current = remaining.filter((candidate) => !remaining.some((other) => other !== candidate && dominates(other.scores!, candidate.scores!)));
    for (const candidate of current) candidate.paretoFront = front;
    const assigned = new Set(current.map((candidate) => candidate.id));
    remaining = remaining.filter((candidate) => !assigned.has(candidate.id));
    front += 1;
  }
  const order = (a: OpportunityRanking, b: OpportunityRanking) =>
    Number(b.eligible) - Number(a.eligible) ||
    (a.paretoFront ?? Number.MAX_SAFE_INTEGER) - (b.paretoFront ?? Number.MAX_SAFE_INTEGER) ||
    (b.weightedScore ?? -1) - (a.weightedScore ?? -1) || a.id.localeCompare(b.id);
  return ranked.sort(order);
}

function dominates(a: NonNullable<OpportunityRanking["scores"]>, b: NonNullable<OpportunityRanking["scores"]>): boolean {
  const keys = ["cost", "delivery", "evidence", "risk"] as const;
  return keys.every((key) => a[key] >= b[key]) && keys.some((key) => a[key] > b[key]);
}

/** Compare preference extremes without changing eligibility or source facts. */
export function rankingSensitivity(raw:unknown){
  const input=inputSchema.parse(raw);
  const order=(weights:typeof input.weights)=>rankOpportunities({...input,weights}).filter(c=>c.eligible).map(c=>c.id);
  return {
    selected:order(input.weights),
    costFirst:order({cost:100,delivery:0,risk:0,evidence:0}),
    deliveryFirst:order({cost:0,delivery:100,risk:0,evidence:0})
  };
}
