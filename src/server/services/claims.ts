import "server-only";
import { privateDNA } from "../intelligence/capability-dna";
import { withdrawal } from "./publication";
import { compile, description } from "../../domain/capabilities/compiler";
import { z } from "zod";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq, desc } from "drizzle-orm";
import { capabilities as table, claimHistory as history } from "../db/schema";
import { type Context, ensure } from "./access";
import { current, advance, type Profile } from "./portal";
import { spec, list, restore } from "../../domain/capabilities/schema";
import { manager } from "../../domain/workspaces/policy";
export async function claims(c: Context, p: Profile) {
  ensure(manager(c.role) && c.org === p.org && !c.personal);
  const rows = await drizzle(c.db)
    .select()
    .from(table)
    .where(and(eq(table.org, c.org), eq(table.profile, p.id)))
    .orderBy(desc(table.observed));
  return rows.map((r) => ({ ...r, spec: spec.parse(r.spec) }));
}
export type Claims = Awaited<ReturnType<typeof claims>>;
export async function saveClaim(c: Context, version: number, a: Record<string, unknown>) {
  const p = await current(c, version);
  const id = z.uuid().optional().parse(a.id);
  const db = drizzle(c.db);
  const old = id ? (await claims(c, p)).find((x) => x.id === id) : null;
  ensure(!id || old, 404);
  let s;
  if (a.action === "restore") {
    ensure(old);
    const [r] = await db
      .select()
      .from(history)
      .where(
        and(
          eq(history.org, c.org),
          eq(history.capability, old.id),
          eq(history.version, z.int().positive().parse(a.revision)),
        ),
      );
    ensure(r);
    s = restore(r.snapshot);
  } else {
    const source =
      a.source === undefined ? old?.spec.source : compile(description.parse(a.source)).source;
    if (a.source !== undefined) ensure(a.reviewed === true, 422);
    s = spec.parse({ ...z.record(z.string(), z.string()).parse(a.data), source });
  }
  const values = {
    org: c.org,
    profile: p.id,
    spec: s,
    process: s.name,
    materials: list(s.materials),
    customization: list(s.customization),
    unit: s.unit,
    min: Number(s.min) || null,
    max: Number(s.max) || null,
    region: s.regions,
    lead: s.lead,
    capacity: s.capacity,
    observed: new Date(),
    expires: s.expiry ? new Date(s.expiry) : null,
    version: (old?.version ?? 0) + 1,
  };
  const [row] = old
    ? await db
        .update(table)
        .set(values)
        .where(and(eq(table.id, old.id), eq(table.org, c.org)))
        .returning()
    : await db.insert(table).values(values).returning();
  await db.insert(history).values({
    org: c.org,
    profile: p.id,
    capability: row.id,
    version: row.version,
    actor: c.uid,
    snapshot: s,
    dna: privateDNA(p.id, row.id, row.version, s, values.observed),
  });
  await advance(
    c,
    p,
    a.action === "restore" ? "Capability restored as private draft" : "Capability saved",
    old?.spec.visibility === "MARKETPLACE_VISIBLE" &&
      p.published &&
      (s.visibility !== "MARKETPLACE_VISIBLE" || s.status !== "ACTIVE")
      ? withdrawal
      : {},
  );
  return row.id;
}
