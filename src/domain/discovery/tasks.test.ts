import { describe, expect, it } from "vitest";
import { buildTask, canonicalTaskInput } from "./tasks";
import { objective } from "./contracts";

const goal = objective.parse({
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["supplier"],
  quantity: 10,
  unit: "pieces",
  permittedSources: ["authorized-suppliers"],
  permittedCapabilities: ["supplier.search"],
});
const hash = (value: string) => value.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0).toString(16).padStart(64, "0").slice(-64);

describe("canonical discovery tasks", () => {
  it("creates stable identities independent of object key order", () => {
    const a = buildTask({ objective: goal, capability: "supplier.search", input: { inquiryId: goal.inquiryId, inquiryRevision: 2 }, priority: 70, reason: "Search approved suppliers." }, hash);
    const b = buildTask({ objective: goal, capability: "supplier.search", input: { inquiryRevision: 2, inquiryId: goal.inquiryId }, priority: 70, reason: "Different display wording does not change the operation." }, hash);
    expect(a.id).toBe(b.id);
    expect(a.state).toBe("ready");
    expect(a.attempts).toBe(0);
  });

  it("changes identity when capability input or dependencies change", () => {
    const common = { objective: goal, capability: "supplier.search", priority: 70, reason: "Search approved suppliers." };
    const a = buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2, limit: 10 } }, hash);
    const b = buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2, limit: 11 } }, hash);
    const c = buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2, limit: 10 }, dependencies: ["b".repeat(64)] }, hash);
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
    expect(c.state).toBe("planned");
  });

  it("rejects invalid inputs, duplicate dependencies and invalid identity digests", () => {
    const common = { objective: goal, capability: "supplier.search", priority: 70, reason: "Search approved suppliers." };
    expect(() => buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2, sql: "select" } }, hash)).toThrow();
    const dep = "c".repeat(64);
    expect(() => buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2 }, dependencies: [dep, dep] }, hash)).toThrow();
    expect(() => buildTask({ ...common, input: { inquiryId: goal.inquiryId, inquiryRevision: 2 } }, () => "invalid")).toThrow();
    expect(canonicalTaskInput({ b: 2, a: 1 })).toBe(canonicalTaskInput({ a: 1, b: 2 }));
    expect(() => canonicalTaskInput({ value: Number.NaN })).toThrow();
  });
});
