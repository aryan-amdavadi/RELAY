import { z } from "zod";
export const types = [
  "SUPPLIER",
  "FACILITY",
  "CAPABILITY",
  "PROCESS",
  "MACHINE",
  "MATERIAL",
  "PRODUCT",
  "SPECIFICATION",
  "SERVICE_REGION",
  "EVIDENCE",
] as const;
export const node = z.strictObject({
  id: z.string().min(1),
  org: z.string().min(1),
  type: z.enum(types),
  name: z.string().min(1),
  state: z.string().default("UNKNOWN"),
  since: z.string().nullable().default(null),
  until: z.string().nullable().default(null),
  revision: z.int().default(1),
});
export type Vertex = z.infer<typeof node>;
export const rules = {
  OPERATES: ["SUPPLIER FACILITY"],
  OWNS: ["FACILITY MACHINE"],
  PROVIDES: ["SUPPLIER CAPABILITY"],
  USES: ["CAPABILITY MACHINE", "CAPABILITY MATERIAL"],
  PROCESSES: ["MACHINE MATERIAL", "PROCESS MATERIAL"],
  PRODUCES: ["CAPABILITY PRODUCT", "PROCESS PRODUCT"],
  SUPPORTS: ["CAPABILITY PROCESS", "CAPABILITY SPECIFICATION"],
  REQUIRES: ["CAPABILITY MATERIAL", "CAPABILITY PROCESS"],
  EXCLUDES: ["CAPABILITY SPECIFICATION"],
  DEPENDS_ON: ["CAPABILITY CAPABILITY"],
  CAN_PRECEDE: ["CAPABILITY CAPABILITY"],
  SERVES: ["CAPABILITY SERVICE_REGION", "SUPPLIER SERVICE_REGION"],
  SUPPORTED_BY: ["CAPABILITY EVIDENCE", "MACHINE EVIDENCE"],
  SUBCONTRACTS_TO: ["CAPABILITY CAPABILITY", "CAPABILITY PROCESS"],
};
export type Relation = keyof typeof rules;
export type Link = {
  from: string;
  to: string;
  type: Relation;
  org: string;
  visibility: "PRIVATE";
  provenance: string;
  state: string;
  since: string | null;
  until: string | null;
  revision: number;
};
export class Graph {
  nodes = new Map<string, Vertex>();
  edges: Link[] = [];
  private keys = new Set<string>();
  private out = new Map<string, Link[]>();
  constructor(readonly org: string) {}
  add(input: z.input<typeof node>) {
    const v = node.parse(input);
    if (v.org !== this.org || this.nodes.has(v.id)) throw Error("Invalid node");
    this.nodes.set(v.id, v);
    return v.id;
  }
  link(from: string, type: Relation, to: string, provenance = "Supplier record", revision?: number) {
    const a = this.nodes.get(from),
      b = this.nodes.get(to),
      key = JSON.stringify([from, type, to]);
    if (!a || !b || a === b || this.keys.has(key) || !rules[type]?.includes(a.type + " " + b.type))
      throw Error("Invalid edge");
    if (type === "DEPENDS_ON") {
      const seen = new Set([to]);
      for (const id of seen) {
        if (id === from || seen.size > 500) throw Error("Invalid dependency");
        for (const e of this.out.get(id) ?? []) if (e.type === type) seen.add(e.to);
      }
    }
    const evidence = type === "SUPPORTED_BY" ? b : a;
    const edge: Link = {
      from,
      type,
      to,
      org: this.org,
      visibility: "PRIVATE",
      provenance,
      revision: revision ?? evidence.revision,
      state: evidence.state,
      since: evidence.since,
      until: evidence.until,
    };
    this.keys.add(key);
    this.edges.push(edge);
    if (!this.out.has(from)) this.out.set(from, []);
    this.out.get(from)!.push(edge);
  }
  walk(id: string, depth = 3, limit = 100, relation?: Relation) {
    if (!this.nodes.has(id)) return [];
    const queue = [{ id, d: 0 }],
      seen = new Set([id]);
    for (const item of queue) {
      if (item.d >= Math.min(6, depth)) continue;
      for (const e of this.out.get(item.id) ?? []) {
        if (queue.length >= Math.min(200, limit)) return queue;
        if (!seen.has(e.to) && (!relation || relation === e.type)) {
          queue.push({ id: e.to, d: item.d + 1 });
          seen.add(e.to);
        }
      }
    }
    return queue;
  }
}
