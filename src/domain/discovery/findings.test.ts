import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { classifyFindings } from "./findings";

const objectiveId = "00000000-0000-4000-8000-000000000001";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const finding = (id: string, change: Record<string, unknown> = {}) => ({
  id: id.repeat(64), objectiveId, capability: "supplier.evaluate", category: "capacity", subjectDigest: "c".repeat(64),
  claimKey: "capacity.sufficient", status: "supported", severity: "material", evidenceRefs: ["e".repeat(64)], explanationCode: "confirmed-evidence", ...change,
});

describe("discovery finding classification", () => {
  it("deduplicates equivalent findings and merges bounded evidence references", () => {
    const result = classifyFindings({ objectiveId, findings: [finding("a"), finding("b", { evidenceRefs: ["f".repeat(64)] })] }, hash);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ status: "supported", severity: "material", evidenceRefs: ["e".repeat(64), "f".repeat(64)] });
  });

  it("preserves conflicting findings and the evidence behind each variant", () => {
    expect(classifyFindings({ objectiveId, findings: [finding("a"), finding("b", { status: "contradicted", severity: "blocking", evidenceRefs: ["f".repeat(64)], explanationCode: "conflicting-evidence" })] }, hash)[0]).toMatchObject({ status: "conflicting", severity: "blocking", variants: [{ status: "contradicted" }, { status: "supported" }] });
    expect(classifyFindings({ objectiveId, findings: [finding("a"), finding("b", { status: "unknown", explanationCode: "missing-evidence" })] }, hash)[0].status).toBe("supported");
  });

  it("rejects cross-objective and malformed findings", () => {
    expect(() => classifyFindings({ objectiveId, findings: [finding("a", { objectiveId: "00000000-0000-4000-8000-000000000002" })] }, hash)).toThrow();
    expect(() => classifyFindings({ objectiveId, findings: [{ ...finding("a"), arbitrary: "instruction" }] }, hash)).toThrow();
  });
});
