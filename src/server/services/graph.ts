import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import { Graph, type Relation, type Vertex } from "../../domain/capability-graph/graph";
import { list } from "../../domain/capabilities/schema";
import { evidenceAt } from "../../domain/procurement/suppliers";
import { inventory } from "./resources";
import type { Profile } from "./portal";
import type { Context } from "./access";
import { relations } from "../db/schema";
export async function graph(c: Context, p: Profile, now = new Date()) {
  const { items, locations, resources } = await inventory(c, p);
  const org = c.org,
    g = new Graph(org);
  const leaf = (from: string, relation: Relation, type: Vertex["type"], names: string[]) => {
    for (const name of new Set(names.filter(Boolean))) {
      const id = type + "-" + name;
      if (!g.nodes.has(id)) g.add({ org, id, name, type });
      g.link(from, relation, id);
    }
  };
  g.add({ org, id: p.id, name: p.name, type: "SUPPLIER", revision: p.version });
  leaf(p.id, "SERVES", "SERVICE_REGION", p.areas);
  for (const r of items) {
    const s = r.spec;
    g.link(
      p.id,
      "PROVIDES",
      g.add({
        org,
        id: r.id,
        type: "CAPABILITY",
        name: s.name,
        state: r.expires && r.expires <= now ? "EXPIRED" : "SELF_DECLARED",
        since: r.observed.toISOString(),
        until: r.expires?.toISOString(),
        revision: r.version,
      }),
    );
    leaf(r.id, "SUPPORTS", "PROCESS", [s.taxonomy === "custom" ? s.name : s.taxonomy]);
    leaf(r.id, "USES", "MATERIAL", r.materials);
    leaf(r.id, "REQUIRES", "MATERIAL", list(s.inputs));
    leaf(r.id, "REQUIRES", "PROCESS", list(s.upstream));
    leaf(r.id, "PRODUCES", "PRODUCT", list(s.products + "," + s.output));
    leaf(r.id, "EXCLUDES", "SPECIFICATION", list(s.exclusions));
    leaf(r.id, "SUPPORTS", "SPECIFICATION", list(s.customization));
    leaf(r.id, "SERVES", "SERVICE_REGION", list(s.regions));
    if (s.execution === "SUBCONTRACTED") leaf(r.id, "SUBCONTRACTS_TO", "PROCESS", [s.name]);
  }
  for (const l of locations)
    g.link(p.id, "OPERATES", g.add({ org, type: "FACILITY", id: l.id, name: l.name }));
  for (const m of resources) {
    g.link(m.facility, "OWNS", g.add({ org, type: "MACHINE", id: m.id, name: m.name }));
    g.link(m.capability, "USES", m.id);
    leaf(m.id, "PROCESSES", "MATERIAL", list(m.details.materials));
  }
  const edges = await drizzle(c.db)
    .select()
    .from(relations)
    .where(and(eq(relations.org, org), eq(relations.profile, p.id)));
  for (const e of edges) g.link(e.capability, e.relation as Relation, e.target, "Workflow", e.version);
  const { rows } = await c.db.query(
    "select e.*,k.version from evidence e join capability k on k.org=e.org and k.id=e.capability where e.org=$1 and k.profile=$2",
    [org, p.id],
  );
  for (const r of rows) {
    const state = evidenceAt(
      r.revision === r.version && r.review !== "REVOKED" ? r.kind : "UNKNOWN",
      r.observed,
      r.expires,
      now,
    );
    g.link(
      r.capability,
      "SUPPORTED_BY",
      g.add({
        org,
        id: r.id,
        type: "EVIDENCE",
        name: r.scope || "Declaration",
        state,
        since: r.observed.toISOString(),
        until: r.expires?.toISOString(),
        revision: r.version,
      }),
    );
    if (r.metadata.machine && resources.some((m) => m.id === r.metadata.machine))
      g.link(r.metadata.machine, "SUPPORTED_BY", r.id);
  }
  return g;
}
export function projection(g: Graph) {
  const nodes = Array.from(g.nodes.values()).slice(0, 200);
  const ids = new Set(nodes.map((n) => n.id));
  const edges = g.edges.filter((e) => ids.has(e.from) && ids.has(e.to)).slice(0, 400);
  return { nodes, edges, truncated: g.nodes.size > nodes.length || g.edges.length > edges.length };
}
