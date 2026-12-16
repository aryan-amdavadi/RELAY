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
    windows: (
      await db
        .select()
        .from(windows)
        .where(and(eq(windows.org, c.org), eq(windows.profile, p.id)))
        .orderBy(desc(windows.version))
    ).map((r) => r.details as Window),
    zone: pref.zone,
    today: localDate(new Date(), pref.zone),
    entries: rows.map((r) => r.details as Plan),
  };
}
export type Planning = Awaited<ReturnType<typeof planning>>;
import { windows } from "../db/schema";
import { schedule, type Window } from "../../domain/capacity/calendar";
export async function addWindow(c: Context, v: number, raw: unknown) {
  const p = await current(c, v),
    s = schedule.parse(raw);
  const plan = await planning(c, p);
  const item = plan.items.find((r) => r.id === s.capability);
  ensure(item);
  const details: Window = {
    ...s,
    revision: item.version,
    zone: plan.zone,
    observed: new Date().toISOString(),
  };
  await drizzle(c.db)
    .insert(windows)
    .values({ org: c.org, profile: p.id, capability: item.id, version: v + 1, details });
  return advance(c, p, "Schedule updated");
}
