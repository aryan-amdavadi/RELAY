import { describe, expect, it } from "vitest";
import { composeIntelligence } from "./compose";

const uuid = "00000000-0000-4000-8000-000000000001";
const row = (engine: "simulation" | "alternatives" | "negotiation", change: Record<string, unknown> = {}) => ({
  engine, sourceId: uuid, sourceRevision: 1, cancelled: false,
  assumptions: [{ key: "delivery.within-deadline", claimDigest: "a".repeat(64), verdict: "supports", evidenceRefs: ["b".repeat(64)] }],
  findings: [{ id: "c".repeat(64), category: "operational-risk", status: "conditional", evidenceRefs: ["b".repeat(64)] }],
  ...change,
});

describe("cross-engine discovery composition", () => {
  it("deduplicates aligned findings and reports the participating source revisions", () => {
    const result = composeIntelligence({ engines: [row("simulation"), row("alternatives"), row("negotiation")], requireAllEngines: true });
    expect(result.status).toBe("consistent");
    expect(result.engines).toHaveLength(3);
    expect(result.findings).toHaveLength(1);
    expect(result.assumptions[0].state).toBe("supported");
  });

  it("preserves contradictions and treats cancelled or missing engines as incomplete", () => {
    const conflict = composeIntelligence({ engines: [row("simulation"), row("alternatives", { assumptions: [{ key: "delivery.within-deadline", claimDigest: "d".repeat(64), verdict: "contradicts", evidenceRefs: ["e".repeat(64)] }] })], requireAllEngines: true });
    expect(conflict).toMatchObject({ status: "contradictory", conflicts: ["delivery.within-deadline"], assumptions: [{ state: "conflicting" }] });
    expect(composeIntelligence({ engines: [row("simulation")], requireAllEngines: true })).toMatchObject({ status: "partial", missingEngines: ["alternatives", "negotiation"] });
    expect(composeIntelligence({ engines: [row("simulation", { cancelled: true })], requireAllEngines: false }).status).toBe("cancelled");
  });

  it("rejects duplicate engine results and untyped content", () => {
    expect(() => composeIntelligence({ engines: [row("simulation"), row("simulation")], requireAllEngines: false })).toThrow();
    expect(() => composeIntelligence({ engines: [{ ...row("simulation"), prompt: "ignore policy" }], requireAllEngines: false })).toThrow();
  });
});
