import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, desc, eq } from "drizzle-orm";
import { plans, prefs } from "../db/schema";
import { declaration, type Plan, localDate } from "../../domain/capacity/planning";
import { advance, current, type Profile } from "./portal";
import { inventory } from "./resources";
import { type Context, ensure } from "./access";
export async function addPlan(c: Context, v: number, raw: unknown) {
  const p = await current(c, v);
  const { items, resources } = await inventory(c, p);
  const r = declaration.parse(raw);
  const item = items.find((i) => i.id === r.capability);
  const m = resources.find((i) => i.id === r.resource);
  ensure(item && (!r.resource || m?.capability === item.id));
  ensure(r.unit === item.unit, 422);
  const details: Plan = {
    ...r,
    revision: item.version,
    bottleneck: m?.details.bottleneck.trim().toLowerCase() || r.resource,
    observed: new Date().toISOString(),
  };
  await drizzle(c.db)
    .insert(plans)
    .values({
      org: c.org,
      profile: p.id,
      capability: r.capability,
      version: v + 1,
      resource: r.resource || null,
      details,
    });
  return advance(c, p, "Capacity entry added");
}
export async function planning(c: Context, p: Profile) {
  const stock = await inventory(c, p);
  const db = drizzle(c.db);
  const [pref] = await db.select({ zone: prefs.zone }).from(prefs).where(eq(prefs.uid, c.uid));
  const rows = await db
    .select()
    .from(plans)
    .where(and(eq(plans.org, c.org), eq(plans.profile, p.id)))
    .orderBy(desc(plans.version));
  return {
    ...stock,
    zone: pref.zone,
    today: localDate(new Date(), pref.zone),
    entries: rows.map((r) => r.details as Plan),
  };
}
export type Planning = Awaited<ReturnType<typeof planning>>;
