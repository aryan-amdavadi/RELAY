import { z } from "zod";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const key = z.string().trim().min(1).max(80).regex(/^[a-z0-9][a-z0-9._:-]*$/i);
const hypothesisSchema = z.strictObject({
  id: digest,
  category: z.enum(["supplier-feasibility", "capability-coverage", "capacity", "coalition", "delivery", "commercial", "risk", "alternative"]),
  claims: z.array(z.strictObject({ key, expected: z.enum(["true", "false"]) })).min(1).max(32),
});
const evidenceSchema = z.strictObject({
  claimKey: key,
  evidenceId: digest,
  sourceRefDigest: digest,
  verdict: z.enum(["supports", "contradicts", "unknown"]),
  support: z.enum(["SELF_DECLARED", "DOCUMENT_SUPPORTED", "INDEPENDENTLY_VERIFIED", "HISTORICAL_FULFILLMENT", "DISPUTED", "UNKNOWN"]),
  freshness: z.enum(["CURRENT", "EXPIRED", "FUTURE", "UNKNOWN"]),
});
const inputSchema = z.strictObject({
  hypotheses: z.array(hypothesisSchema).max(100),
  evidence: z.array(evidenceSchema).max(1000),
});

export type HypothesisEvaluation = {
  hypothesisId: string;
  category: z.infer<typeof hypothesisSchema>["category"];
  status: "supported" | "provisional" | "contradicted" | "conflicting" | "unresolved" | "insufficient-evidence";
  supportedClaims: number;
  contradictedClaims: number;
  unresolvedClaims: number;
  evidenceIds: string[];
  explanation: string;
};

/** Evaluate claims against sanitized evidence metadata. No source text is parsed or acted upon. */
export function evaluateHypotheses(raw: unknown): HypothesisEvaluation[] {
  const input = inputSchema.parse(raw);
  const ids = new Set<string>();
  for (const hypothesis of input.hypotheses) {
    if (ids.has(hypothesis.id)) throw new Error("Duplicate discovery hypothesis identity");
    ids.add(hypothesis.id);
    if (new Set(hypothesis.claims.map((claim) => claim.key)).size !== hypothesis.claims.length)
      throw new Error("Duplicate claim in discovery hypothesis");
  }

  return input.hypotheses.map((hypothesis) => {
    let supportedClaims = 0;
    let contradictedClaims = 0;
    let unresolvedClaims = 0;
    let hasProvisionalSupport = false;
    let hasInsufficient = false;
    const evidenceIds = new Set<string>();
    for (const claim of hypothesis.claims) {
      const relevant = input.evidence.filter((item) => item.claimKey === claim.key);
      const current = relevant.filter((item) => item.freshness === "CURRENT" && item.support !== "DISPUTED" && item.support !== "UNKNOWN" && item.verdict !== "unknown");
      const supporting = current.filter((item) => item.verdict === "supports");
      const opposing = current.filter((item) => item.verdict === "contradicts");
      const strongSupport = supporting.filter((item) => item.support === "DOCUMENT_SUPPORTED" || item.support === "INDEPENDENTLY_VERIFIED");
      const strongOpposition = opposing.filter((item) => item.support === "DOCUMENT_SUPPORTED" || item.support === "INDEPENDENTLY_VERIFIED");
      for (const item of relevant) evidenceIds.add(item.evidenceId);
      if (strongSupport.length > 0 && strongOpposition.length > 0) {
        supportedClaims += 1;
        contradictedClaims += 1;
      } else if (strongOpposition.length > 0) {
        contradictedClaims += 1;
      } else if (strongSupport.length > 0) {
        supportedClaims += 1;
      } else if (supporting.length > 0 && opposing.length > 0) {
        supportedClaims += 1;
        contradictedClaims += 1;
        hasProvisionalSupport = true;
      } else if (supporting.length > 0) {
        supportedClaims += 1;
        hasProvisionalSupport = true;
      } else if (opposing.length > 0) {
        contradictedClaims += 1;
        hasProvisionalSupport = true;
      } else {
        unresolvedClaims += 1;
        if (relevant.length > 0) hasInsufficient = true;
      }
    }

    const status: HypothesisEvaluation["status"] = supportedClaims > 0 && contradictedClaims > 0
      ? "conflicting"
      : contradictedClaims > 0
        ? "contradicted"
        : unresolvedClaims > 0
          ? hasInsufficient && supportedClaims === 0 ? "insufficient-evidence" : "unresolved"
          : hasProvisionalSupport ? "provisional" : "supported";
    const explanation = status === "supported"
      ? "All required claims have current document-supported or independently verified evidence."
      : status === "provisional"
        ? "Current evidence supports the claims, but at least one claim relies only on self-declared or historical evidence."
        : status === "contradicted"
          ? "Current document-supported or independently verified evidence contradicts at least one required claim."
          : status === "conflicting"
            ? "Current evidence supports and contradicts required claims; resolve the conflict before treating this hypothesis as established."
            : status === "insufficient-evidence"
              ? "Available evidence is stale, disputed, unknown or otherwise insufficient to evaluate at least one required claim."
              : "At least one required claim has no adequate current evidence.";
    return {
      hypothesisId: hypothesis.id,
      category: hypothesis.category,
      status,
      supportedClaims,
      contradictedClaims,
      unresolvedClaims,
      evidenceIds: [...evidenceIds].sort().slice(0, 64),
      explanation,
    };
  });
}
