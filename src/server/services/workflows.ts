import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import { relations } from "../db/schema";
import { workflow, missing } from "../../domain/capability-graph/dependencies";
import { graph } from "./graph";
import { advance, current, type Profile } from "./portal";
import { type Context, ensure } from "./access";
import { claims } from "./claims";
import { z } from "zod";
export async function connect(c: Context, v: number, a: Record<string, unknown>) {
  const p = await current(c, v),
    db = drizzle(c.db);
  if (a.action === "unlink") {
    const r = await db
      .delete(relations)
      .where(
        and(
          eq(relations.org, c.org),
          eq(relations.profile, p.id),
          eq(relations.id, z.uuid().parse(a.id)),
        ),
      )
      .returning();
    ensure(r.length);
  } else {
    const e = workflow.parse(a.data);
    const g = await graph(c, p);
    try {
      g.link(e.capability, e.relation, e.target);
    } catch {
      ensure(false, 422);
    }
    await db
      .insert(relations)
      .values({
        org: c.org,
        profile: p.id,
        version: v + 1,
        capability: e.capability,
        target: e.target,
        relation: e.relation,
        details: e,
      });
  }
  return advance(c, p, "Process workflow updated");
}
export async function dependencies(c: Context, p: Profile) {
  const items = await claims(c, p);
  const edges = await drizzle(c.db)
    .select()
    .from(relations)
    .where(and(eq(relations.org, c.org), eq(relations.profile, p.id)));
  return {
    edges: edges.map((e) => ({ ...e, details: workflow.parse(e.details) })),
    items: items.map((i) => ({
      ...i,
      ...missing(
        i.spec,
        items
          .filter(
            (t) =>
              edges.some(
                (e) => e.capability === i.id && e.target === t.id && e.relation === "DEPENDS_ON",
              ) &&
              (!t.expires || t.expires > new Date()),
          )
          .map((t) => t.spec),
      ),
    })),
  };
}
