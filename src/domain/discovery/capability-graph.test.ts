import { describe, expect, it } from "vitest";
import { buildCapabilityGraph } from "./capability-graph";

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
const claims = [
  {
    supplierRef: "a".repeat(64),
    supplierName: "Fictional Coating House",
    publicationRevision: 3,
    claimName: "Foil stamping",
    process: "Finishing",
    products: ["Gift boxes"],
    materials: ["Rigid board"],
    upstream: ["Box manufacturing", "Foil stamping"],
    support: "SUPPORTED",
    conditions: "",
    execution: "IN_HOUSE",
    observed: "2026-12-15T00:00:00Z",
    expiry: "2027-01-01T00:00:00Z",
  },
  {
    supplierRef: "b".repeat(64),
    supplierName: "Fictional Print Works",
    publicationRevision: 1,
    claimName: "Offset printing",
    process: "Printing",
    products: ["Gift boxes"],
    materials: ["Kraft paper"],
    upstream: [],
    support: "SUPPORTED",
    conditions: "",
    execution: "IN_HOUSE",
    observed: "2026-10-01T00:00:00Z",
    expiry: "2026-11-01T00:00:00Z",
  },
];

describe("published manufacturing capability graph", () => {
  it("builds provenance-bound supplier, process, product and material edges", () => {
    const graph = buildCapabilityGraph(claims, hasher(), { maxNodes: 64, maxEdges: 128, asOf: "2026-12-16T00:00:00Z" });
    expect(graph.truncated).toBe(false);
    expect(graph.nodes.filter((node) => node.kind === "supplier").map((node) => node.label)).toEqual([
      "Fictional Coating House",
      "Fictional Print Works",
    ]);
    expect(graph.edges.some((edge) => edge.relation === "supports-product")).toBe(true);
    expect(graph.edges.some((edge) => edge.relation === "supports-material")).toBe(true);
    expect(graph.edges.every((edge) => edge.evidenceRef.startsWith("published-snapshot:"))).toBe(true);
  });

  it("preserves stale and conditional declarations without upgrading them to supported", () => {
    const graph = buildCapabilityGraph(claims, hasher(), { maxNodes: 64, maxEdges: 128, asOf: "2026-12-16T00:00:00Z" });
    expect(graph.nodes.find((node) => node.label === "Foil stamping")?.status).toBe("supported-declaration");
    expect(graph.nodes.find((node) => node.label === "Offset printing")?.status).toBe("stale-evidence");
    expect(graph.edges.some((edge) => edge.from === edge.to)).toBe(false);
    const conditional = buildCapabilityGraph([{ ...claims[0], conditions: "Subject to artwork review" }], hasher(), { maxNodes: 32, maxEdges: 64, asOf: "2026-12-16T00:00:00Z" });
    expect(conditional.nodes.find((node) => node.kind === "capability")?.status).toBe("conditional-declaration");
  });

  it("caps graph expansion and rejects malformed source claims", () => {
    const graph = buildCapabilityGraph(claims, hasher(), { maxNodes: 2, maxEdges: 1, asOf: "2026-12-16T00:00:00Z" });
    expect(graph.nodes.length).toBeLessThanOrEqual(2);
    expect(graph.edges.length).toBeLessThanOrEqual(1);
    expect(graph.truncated).toBe(true);
    expect(() => buildCapabilityGraph([{ ...claims[0], supplierRef: "private-name" }], hasher(), { maxNodes: 10, maxEdges: 10, asOf: "2026-12-16T00:00:00Z" })).toThrow();
  });
});
