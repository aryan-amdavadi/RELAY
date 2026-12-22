import { describe, expect, it } from "vitest";
import { analyzeEvidenceGaps } from "./gaps";

const objectiveId = "018f5c4a-4a1b-7c21-90ab-8b83afbd2201";
const hash = (value: string) => value.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0).toString(16).padStart(64, "0").slice(-64);
const input = {
  objectiveId,
  requiredFacts: [
    { field: "delivery deadline", mandatory: true, known: false, sourceRef: null },
    { field: "preferred finish", mandatory: false, known: false, sourceRef: "confirmed-inquiry:3" },
  ],
  candidateChecks: [
    { supplierRef: "a".repeat(64), dimension: "capacity", mandatory: true, verdict: "UNKNOWN", reason: "No current capacity declaration", evidenceRef: "published:a" },
    { supplierRef: "b".repeat(64), dimension: "capacity", mandatory: true, verdict: "UNKNOWN", reason: "No current capacity declaration", evidenceRef: "published:b" },
    { supplierRef: "c".repeat(64), dimension: "material", mandatory: true, verdict: "PASS", reason: "Material matches", evidenceRef: "published:c" },
  ],
  evidence: [
    { id: "d".repeat(64), field: "quotation", support: "DISPUTED", freshness: "CURRENT", sourceRef: "offer:d" },
    { id: "e".repeat(64), field: "lead time", support: "DOCUMENT_SUPPORTED", freshness: "EXPIRED", sourceRef: "claim:e" },
    { id: "f".repeat(64), field: "capacity", support: "SELF_DECLARED", freshness: "FUTURE", sourceRef: "claim:f" },
  ],
  retrievalTruncated: true,
  permittedCapabilities: ["evidence.gaps", "clarification.recommend", "supplier.search"],
};

describe("material evidence gap intelligence", () => {
  it("prioritizes mandatory unknowns and groups repeated candidate gaps", () => {
    const gaps = analyzeEvidenceGaps(input, hash);
    expect(gaps[0]).toMatchObject({ field: "delivery deadline", severity: "blocking", kind: "unknown" });
    const capacity = gaps.find((gap) => gap.field === "capacity" && gap.evidenceRefs.includes("published:a"));
    expect(capacity?.evidenceRefs).toEqual(["published:a", "published:b"]);
    expect(capacity?.nextCapability).toBe("clarification.recommend");
    expect(capacity?.requiresApproval).toBe(true);
  });

  it("classifies disputed, expired, future and truncated sources without inferring facts", () => {
    const gaps = analyzeEvidenceGaps(input, hash);
    expect(gaps.some((gap) => gap.kind === "contradictory" && gap.field === "quotation")).toBe(true);
    expect(gaps.some((gap) => gap.kind === "stale" && gap.field === "lead time")).toBe(true);
    expect(gaps.some((gap) => gap.field === "supplier search coverage" && gap.kind === "retrieval-incomplete")).toBe(true);
    expect(gaps.every((gap) => !("value" in gap) && !("amountPaise" in gap))).toBe(true);
  });

  it("does not recommend capabilities outside the objective's permission", () => {
    const gaps = analyzeEvidenceGaps({ ...input, permittedCapabilities: [] }, hash);
    expect(gaps.every((gap) => gap.nextCapability === null && !gap.requiresApproval)).toBe(true);
  });
});

it("prioritizes shared blockers without asking about an already excluded candidate",()=>{
  const more=[...input.candidateChecks,
    {...input.candidateChecks[0],dimension:"artwork"},
    {...input.candidateChecks[2],dimension:"finish",verdict:"UNKNOWN"},
    {...input.candidateChecks[2],verdict:"FAIL"}];
  const rows=analyzeEvidenceGaps({...input,candidateChecks:more},hash);
  expect(rows[1]).toMatchObject({field:"capacity",affectedCandidates:["a".repeat(64),"b".repeat(64)]});
  expect(rows.findIndex(r=>r.field==="artwork")).toBeGreaterThan(1);
  expect(rows.some(r=>r.field==="finish")).toBe(false);
});
