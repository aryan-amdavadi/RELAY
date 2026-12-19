import { describe, expect, it } from "vitest";
import { buildEvidenceGraph } from "./evidence";

function hasher() {
  const ids = new Map<string, string>();
  let next = 1;
  return (value: string) => {
    let id = ids.get(value);
    if (!id) {
      id = next.toString(16).padStart(64, "0");
      ids.set(value, id);
      next += 1;
    }
    return id;
  };
}
const sourceRef = "private-reference-that-must-not-escape";
const items = [
  { source: "authorized-suppliers", sourceRef, sourceRevision: 1, field: "capacity", claimDigest: "a".repeat(64), support: "DOCUMENT_SUPPORTED", observedAt: "2026-12-10T00:00:00Z", validUntil: "2027-01-01T00:00:00Z" },
  { source: "authorized-suppliers", sourceRef, sourceRevision: 2, field: "capacity", claimDigest: "b".repeat(64), support: "DISPUTED", observedAt: "2026-12-12T00:00:00Z", validUntil: "2027-01-01T00:00:00Z" },
  { source: "authorized-suppliers", sourceRef, sourceRevision: 3, field: "lead-time", claimDigest: "c".repeat(64), support: "SELF_DECLARED", observedAt: "2026-12-12T00:00:00Z", validUntil: "2026-12-15T00:00:00Z" },
  { source: "simulations", sourceRef: "simulation-ref", sourceRevision: 1, field: "delivery-risk", claimDigest: "d".repeat(64), support: "UNKNOWN", observedAt: "2026-12-17T00:00:00Z", validUntil: "2027-01-01T00:00:00Z", derivedFrom: [{ source: "authorized-suppliers", sourceRef }] },
];
const asOf = "2026-12-16T00:00:00Z";

describe("evidence provenance graph", () => {
  it("preserves source revision, source class and explicit support status without raw references", () => {
    const graph = buildEvidenceGraph(items, asOf, hasher());
    expect(graph.nodes).toHaveLength(4);
    expect(graph.nodes.some((node) => node.sourceRevision === 2 && node.support === "DISPUTED")).toBe(true);
    expect(JSON.stringify(graph)).not.toContain(sourceRef);
    expect(graph.edges.some((edge) => edge.relation === "contradicts")).toBe(true);
    expect(graph.edges.some((edge) => edge.relation === "derived-from")).toBe(true);
  });

  it("classifies fresh, expired, future and incomplete evidence conservatively", () => {
    const graph = buildEvidenceGraph(items, asOf, hasher());
    expect(graph.nodes.find((node) => node.field === "capacity" && node.sourceRevision === 1)?.freshness).toBe("CURRENT");
    expect(graph.nodes.find((node) => node.field === "lead-time")?.freshness).toBe("EXPIRED");
    expect(graph.nodes.find((node) => node.field === "delivery-risk")?.freshness).toBe("FUTURE");
    const missing = buildEvidenceGraph([{ ...items[0], observedAt: null, validUntil: null }], asOf, hasher());
    expect(missing.nodes[0].freshness).toBe("UNKNOWN");
  });

  it("marks source revisions that supersede prior identical claims and caps graph expansion", () => {
    const sameClaim = [items[0], { ...items[0], sourceRevision: 4 }];
    const graph = buildEvidenceGraph(sameClaim, asOf, hasher());
    expect(graph.edges.some((edge) => edge.relation === "supersedes")).toBe(true);
    const bounded = buildEvidenceGraph(items, asOf, hasher(), { nodes: 2, edges: 1 });
    expect(bounded.nodes).toHaveLength(2);
    expect(bounded.edges.length).toBeLessThanOrEqual(1);
    expect(bounded.truncated).toBe(true);
  });
});
