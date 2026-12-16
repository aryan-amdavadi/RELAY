import { spec } from "../domain/capabilities/schema";
import { summary, type Passport } from "../domain/suppliers/passport";
import { Graph } from "../domain/capability-graph/graph";
import { missing } from "../domain/capability-graph/dependencies";
export const demos = [
  {
    label: "A · Fictional box maker",
    rate: 500,
    proof: "SELF_DECLARED",
    claims: [
      {
        name: "Rigid box manufacturing",
        taxonomy: "rigid-box-manufacturing",
        materials: "Rigid board",
        min: "100",
        customization: "Standard printing",
        personalization: "UNSUPPORTED",
        upstream: "Individual name printing",
      },
    ],
  },
  {
    label: "B · Fictional print studio",
    rate: 300,
    proof: "DOCUMENT_SUPPORTED",
    claims: [
      {
        name: "Variable-data printing",
        taxonomy: "variable-data-printing",
        inputs: "Compatible premanufactured boxes",
        personalization: "SUPPORTED",
        customization: "Individual name printing",
      },
    ],
  },
  {
    label: "C · Fictional fulfillment partner",
    rate: null,
    proof: "EXPIRED",
    claims: [
      { name: "Quality inspection", taxonomy: "quality-inspection" },
      { name: "Packing", taxonomy: "packing" },
      { name: "Shipment coordination", taxonomy: "shipment-coordination" },
    ],
  },
];
export function demonstration(i: number, now: Date) {
  const d = demos[i],
    org = "fictional-" + i,
    graph = new Graph(org),
    updated = now.toISOString();
  graph.add({ org, name: d.label, id: org, type: "SUPPLIER" });
  const claims = d.claims.map((c) =>
    spec.parse({
      ...c,
      unit: "boxes",
      execution: "IN_HOUSE",
      status: "ACTIVE",
      support: "SUPPORTED",
      visibility: "MARKETPLACE_VISIBLE",
    }),
  );
  for (const [j, s] of claims.entries()) {
    const id = "claim-" + j;
    graph.link(org, "PROVIDES", graph.add({ org, id, name: s.name, type: "CAPABILITY" }));
    graph.link(
      id,
      "SUPPORTED_BY",
      graph.add({ org, id: "proof-" + j, name: "Synthetic sample", type: "EVIDENCE", state: d.proof }),
    );
    if (s.materials)
      graph.link(
        id,
        "USES",
        graph.add({ org, id: "material-" + j, name: s.materials, type: "MATERIAL" }),
      );
    if (j) graph.link(id, "DEPENDS_ON", "claim-" + (j - 1));
  }
  const view: Passport = {
    revision: 1,
    updated,
    name: d.label,
    description: d.rate
      ? "Fictional declaration · " + d.rate + " boxes per working day"
      : "Fictional service declaration",
    contact: "",
    machines: [],
    regions: [],
    claims: claims.map((s) => ({
      ...summary(s),
      observed: updated,
      expiry: null,
      zone: "",
      availability: "Unknown",
      validThrough: updated,
      evidence: [
        {
          scope: "Fictional sample",
          state: d.proof,
          until: d.proof === "EXPIRED" ? updated : new Date(now.getTime() + 86400000).toISOString(),
        },
      ],
    })),
  };
  return { graph, view, gaps: missing(claims[0], []).missing };
}
