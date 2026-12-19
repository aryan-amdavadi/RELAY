import { describe, expect, it } from "vitest";
import { evaluateHypotheses } from "./hypotheses";

const id = (n: string) => n.repeat(64);
const hypothesis = { id: id("a"), category: "supplier-feasibility" as const, claims: [{ key: "capacity.sufficient", expected: "true" as const }] };
const evidence = (change: Record<string, unknown> = {}) => ({
  claimKey: "capacity.sufficient",
  evidenceId: id("b"),
  sourceRefDigest: id("c"),
  verdict: "supports" as const,
  support: "INDEPENDENTLY_VERIFIED" as const,
  freshness: "CURRENT" as const,
  ...change,
});

describe("discovery hypothesis evaluation", () => {
  it("establishes a hypothesis only from current strong evidence", () => {
    expect(evaluateHypotheses({ hypotheses: [hypothesis], evidence: [evidence()] })[0]).toMatchObject({ status: "supported", supportedClaims: 1, contradictedClaims: 0, unresolvedClaims: 0 });
  });

  it("keeps self-declared evidence provisional and stale or disputed evidence unresolved", () => {
    expect(evaluateHypotheses({ hypotheses: [hypothesis], evidence: [evidence({ support: "SELF_DECLARED" })] })[0].status).toBe("provisional");
    expect(evaluateHypotheses({ hypotheses: [hypothesis], evidence: [evidence({ freshness: "EXPIRED" })] })[0].status).toBe("insufficient-evidence");
    expect(evaluateHypotheses({ hypotheses: [hypothesis], evidence: [evidence({ support: "DISPUTED" })] })[0].status).toBe("insufficient-evidence");
  });

  it("preserves contradictory evidence and refuses duplicate claim identities", () => {
    expect(evaluateHypotheses({ hypotheses: [hypothesis], evidence: [evidence(), evidence({ evidenceId: id("d"), verdict: "contradicts" })] })[0].status).toBe("conflicting");
    expect(() => evaluateHypotheses({ hypotheses: [{ ...hypothesis, claims: [hypothesis.claims[0], hypothesis.claims[0]] }], evidence: [] })).toThrow();
  });
});
