import { z } from "zod";
import { source, type Source } from "./contracts";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const evidenceInput = z.strictObject({
  source: source,
  sourceRef: z.string().trim().min(1).max(200),
  sourceRevision: z.int().min(1),
  field: z.string().trim().min(1).max(120),
  claimDigest: digest,
  support: z.enum(["SELF_DECLARED", "DOCUMENT_SUPPORTED", "INDEPENDENTLY_VERIFIED", "HISTORICAL_FULFILLMENT", "DISPUTED", "UNKNOWN"]),
  observedAt: z.iso.datetime({ offset: true }).nullable(),
  validUntil: z.iso.datetime({ offset: true }).nullable(),
  derivedFrom: z.array(z.strictObject({ source: source, sourceRef: z.string().trim().min(1).max(200) })).max(16).default([]),
});
export type EvidenceInput = z.infer<typeof evidenceInput>;
export type EvidenceNode = { id: string; source: Source; sourceRefDigest: string; sourceRevision: number; field: string; claimDigest: string; support: EvidenceInput["support"]; freshness: "CURRENT" | "EXPIRED" | "FUTURE" | "UNKNOWN" };
export type EvidenceRelation = "supports" | "contradicts" | "supersedes" | "derived-from";
export type EvidenceEdge = { from: string; to: string; relation: EvidenceRelation };
export type EvidenceGraph = { nodes: EvidenceNode[]; edges: EvidenceEdge[]; truncated: boolean };
export type Hash = (canonical: string) => string;

function freshness(item: EvidenceInput, asOf: string): EvidenceNode["freshness"] {
  if (item.observedAt && Date.parse(item.observedAt) > Date.parse(asOf)) return "FUTURE";
  if (item.validUntil && Date.parse(item.validUntil) <= Date.parse(asOf)) return "EXPIRED";
  if (!item.observedAt || !item.validUntil) return "UNKNOWN";
  return "CURRENT";
}

export function buildEvidenceGraph(raw: unknown, asOf: string, hash: Hash, limits = { nodes: 1000, edges: 2000 }): EvidenceGraph {
  const input = z.array(evidenceInput).max(1000).parse(raw);
  const instant = z.iso.datetime({ offset: true }).parse(asOf);
  const nodeLimit = z.int().min(1).max(1000).parse(limits.nodes);
  const edgeLimit = z.int().min(1).max(2000).parse(limits.edges);
  const nodes = new Map<string, EvidenceNode>();
  const edges = new Map<string, EvidenceEdge>();
  const sources = new Map<string, string[]>();
  const derivations: Array<{ id: string; parents: Array<{ source: Source; sourceRef: string }> }> = [];
  let truncated = false;
  const addEdge = (from: string, to: string, relation: EvidenceRelation) => {
    if (from === to) return;
    const key = JSON.stringify([from, to, relation]);
    if (edges.has(key)) return;
    if (edges.size >= edgeLimit) {
      truncated = true;
      return;
    }
    edges.set(key, { from, to, relation });
  };
  for (const rawItem of input) {
    const item = evidenceInput.parse(rawItem);
    const sourceRefDigest = hash(JSON.stringify(["source-ref", item.source, item.sourceRef]));
    const id = hash(JSON.stringify(["evidence-v1", item.source, sourceRefDigest, item.sourceRevision, item.field, item.claimDigest]));
    if (!digest.safeParse(sourceRefDigest).success || !digest.safeParse(id).success)
      throw new Error("Invalid evidence identity digest");
    const existing = nodes.get(id);
    if (existing) continue;
    if (nodes.size >= nodeLimit) {
      truncated = true;
      break;
    }
    nodes.set(id, {
      id,
      source: item.source,
      sourceRefDigest,
      sourceRevision: item.sourceRevision,
      field: item.field,
      claimDigest: item.claimDigest,
      support: item.support,
      freshness: freshness(item, instant),
    });
    sources.set(sourceRefDigest, [...(sources.get(sourceRefDigest) ?? []), id]);
  }
  const list = [...nodes.values()];
  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    for (const b of list.slice(i + 1)) {
      if (a.sourceRefDigest !== b.sourceRefDigest || a.field !== b.field) continue;
      if (a.claimDigest !== b.claimDigest) addEdge(a.id, b.id, "contradicts");
      else if (a.sourceRevision < b.sourceRevision) addEdge(a.id, b.id, "supersedes");
    }
  }
  for (const item of input) {
    const sourceRefDigest = hash(JSON.stringify(["source-ref", item.source, item.sourceRef]));
    const id = hash(JSON.stringify(["evidence-v1", item.source, sourceRefDigest, item.sourceRevision, item.field, item.claimDigest]));
    derivations.push({ id, parents: item.derivedFrom });
  }
  for (const derived of derivations) {
    for (const parent of derived.parents) {
      const parentRefDigest = hash(JSON.stringify(["source-ref", parent.source, parent.sourceRef]));
      for (const parentId of sources.get(parentRefDigest) ?? []) addEdge(derived.id, parentId, "derived-from");
    }
  }
  return { nodes: list, edges: [...edges.values()], truncated };
}
