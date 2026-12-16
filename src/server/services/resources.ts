import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import { sites, equipment } from "../../domain/capabilities/resources";
import { machines, facilities } from "../db/schema";
import { advance, current, type Profile } from "./portal";
import { claims } from "./claims";
import { type Context, ensure } from "./access";
export async function inventory(c: Context, p: Profile) {
  const items = await claims(c, p);
  const db = drizzle(c.db);
  const locations = await db
    .select()
    .from(facilities)
    .where(and(eq(facilities.org, c.org), eq(facilities.profile, p.id)));
  const resources = await db
    .select()
    .from(machines)
    .where(and(eq(machines.org, c.org), eq(machines.profile, p.id)));
  return {
    items,
    locations: locations.map((r) => ({ ...r, details: sites.parse(r.details) })),
    resources: resources.map((r) => ({ ...r, details: equipment.parse(r.details) })),
  };
}
export type Inventory = Awaited<ReturnType<typeof inventory>>;
export async function registerAsset(c: Context, v: number, a: Record<string, unknown>) {
  const p = await current(c, v);
  const db = drizzle(c.db);
  const owner = { org: c.org, profile: p.id };
  if (a.action === "facility") {
    const details = sites.parse(a.data);
    await db.insert(facilities).values({ ...owner, name: details.name, details });
  } else {
    const details = equipment.parse(a.data);
    const { items, locations } = await inventory(c, p);
    ensure(
      items.some((i) => i.id === details.capability) && locations.some((i) => i.id === details.facility),
    );
    await db
      .insert(machines)
      .values({
        ...owner,
        facility: details.facility,
        capability: details.capability,
        name: details.name,
        details,
      });
  }
  return advance(c, p, "Production asset registered");
}
