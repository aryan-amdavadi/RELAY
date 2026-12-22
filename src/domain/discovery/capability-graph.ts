import { z } from "zod";

const label = z.string().trim().min(1).max(120);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const publishedClaim = z.strictObject({
  supplierRef: digest,
  supplierName: label,
  publicationRevision: z.int().min(1),
  claimName: label,
  process: label,
  products: z.array(label).max(32),
  materials: z.array(label).max(32),
  upstream: z.array(label).max(32),
  support: z.enum(["SUPPORTED", "CONDITIONAL", "UNSUPPORTED", "UNKNOWN"]),
  conditions: z.string().max(400),
  execution: z.enum(["IN_HOUSE", "SUBCONTRACTED", "UNKNOWN"]),
  observed: z.iso.datetime({ offset: true }),
  expiry: z.iso.datetime({ offset: true }).nullable(),
});
export type PublishedClaim = z.infer<typeof publishedClaim>;
export type CapabilityNode = { id: string; kind: "supplier" | "capability" | "process" | "product" | "material"; label: string; evidenceRef: string | null; status: string };
export type CapabilityEdge = { from: string; to: string; relation: "declares" | "performs" | "supports-product" | "supports-material" | "declares-upstream"; evidenceRef: string };
export type CapabilityGraph = { nodes: CapabilityNode[]; edges: CapabilityEdge[]; truncated: boolean };
export type Digest = (canonical: string) => string;

function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (typeof value === "object") return "{" + Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => JSON.stringify(key) + ":" + canonical(item)).join(",") + "}";
  throw new Error("Invalid graph identity input");
}

export function buildCapabilityGraph(raw: unknown, hash: Digest, limits: { maxNodes: number; maxEdges: number; asOf: string }): CapabilityGraph {
  const claims = z.array(publishedClaim).max(500).parse(raw);
  const maxNodes = z.int().min(1).max(256).parse(limits.maxNodes);
  const maxEdges = z.int().min(1).max(512).parse(limits.maxEdges);
  const asOf = z.iso.datetime({ offset: true }).parse(limits.asOf);
  const nodes = new Map<string, CapabilityNode>();
  const edges = new Map<string, CapabilityEdge>();
  let truncated = false;
  const addNode = (kind: CapabilityNode["kind"], label: string, evidenceRef: string | null, status: string) => {
    const id = hash(canonical(["published-capability-v1", kind, label.trim().toLowerCase(), evidenceRef]));
    if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid graph digest");
    if (!nodes.has(id)) {
      if (nodes.size >= maxNodes) {
        truncated = true;
        return null;
      }
      nodes.set(id, { id, kind, label, evidenceRef, status });
    }
    return id;
  };
  const addEdge = (from: string | null, to: string | null, relation: CapabilityEdge["relation"], evidenceRef: string) => {
    if (!from || !to || from === to) return;
    const key = JSON.stringify([from, relation, to]);
    if (edges.has(key)) return;
    if (edges.size >= maxEdges) {
      truncated = true;
      return;
    }
    edges.set(key, { from, to, relation, evidenceRef });
  };
  for (const rawClaim of claims) {
    const claim = publishedClaim.parse(rawClaim);
    const evidenceRef = "published-snapshot:" + claim.supplierRef + ":" + claim.publicationRevision;
    const supplier = addNode("supplier", claim.supplierName, evidenceRef, "published");
    const fresh = Date.parse(claim.observed) <= Date.parse(asOf) && (claim.expiry === null || Date.parse(claim.expiry) > Date.parse(asOf));
    const effective = fresh && claim.support === "SUPPORTED" && !claim.conditions && claim.execution === "IN_HOUSE";
    const status = !fresh ? "stale-evidence" : effective ? "supported-declaration" : "conditional-declaration";
    const capability = addNode("capability", claim.claimName, evidenceRef, status);
    addEdge(supplier, capability, "declares", evidenceRef);
    const process = addNode("process", claim.process, evidenceRef, "declared");
    addEdge(capability, process, "performs", evidenceRef);
    for (const product of claim.products) {
      const target = addNode("product", product, evidenceRef, "declared");
      addEdge(capability, target, "supports-product", evidenceRef);
    }
    for (const material of claim.materials) {
      const target = addNode("material", material, evidenceRef, "declared");
      addEdge(capability, target, "supports-material", evidenceRef);
    }
    for (const dependency of claim.upstream) {
      const target = addNode("capability", dependency, evidenceRef, "declared-upstream-unmatched");
      addEdge(capability, target, "declares-upstream", evidenceRef);
    }
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()], truncated };
}
