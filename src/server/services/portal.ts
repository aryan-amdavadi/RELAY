import "server-only";
import { moderate } from "./review";
import { publication } from "./publication";
import { connect } from "./workflows";
import { savePassport } from "./passport";
import { review } from "./review";
import { addWindow } from "./planning";
import { addPlan } from "./planning";
import { registerAsset } from "./resources";
import { saveClaim } from "./claims";
import { z } from "zod";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq } from "drizzle-orm";
import { profiles, profileHistory } from "../db/schema";
import { type Context, ensure, event } from "./access";
import { manager } from "../../domain/workspaces/policy";
import { type Business, sections, complete, transition } from "../../domain/suppliers/profile";
type Details = { business: Business; step: number };
export async function profile(c: Context) {
  ensure(!c.personal && manager(c.role));
  const [row] = await drizzle(c.db)
    .select()
    .from(profiles)
    .where(and(eq(profiles.org, c.org), eq(profiles.managed, true)))
    .for("update");
  return row ? { ...row, ...(row.details as Details) } : null;
}
export type Profile = NonNullable<Awaited<ReturnType<typeof profile>>>;
export async function current(c: Context, version: number) {
  const p = await profile(c);
  ensure(p && p.version === version, 409);
  ensure(["ACTIVE_PRIVATE", "PUBLISHED"].includes(p.lifecycle));
  return p;
}
export async function advance(
  c: Context,
  p: Profile,
  kind: string,
  changes: Partial<typeof profiles.$inferInsert> = {},
) {
  const db = drizzle(c.db);
  const [next] = await db
    .update(profiles)
    .set({ ...changes, updatedAt: new Date(), version: p.version + 1 })
    .where(and(eq(profiles.org, c.org), eq(profiles.id, p.id), eq(profiles.version, p.version)))
    .returning();
  ensure(next, 409);
  await db.insert(profileHistory).values({
    org: c.org,
    actor: c.uid,
    profile: p.id,
    version: next.version,
    snapshot: { kind, lifecycle: next.lifecycle, details: next.details, published: next.published },
  });
  await event(c, kind, p.id);
  return next.version;
}
export async function onboarding(c: Context, version: number, raw: unknown) {
  const { action, step, data } = z
    .strictObject({
      action: z.enum(["step", "activate", "archive", "reopen"]),
      step: z.int().min(0).max(7).default(0),
      data: z.unknown().optional(),
    })
    .parse(raw);
  let p = await profile(c);
  ensure((p?.version ?? 0) === version, 409);
  if (action === "step") {
    ensure(!p || (!["ARCHIVED", "SUSPENDED"].includes(p.lifecycle) && step <= p.step));
    ensure(p || step === 0);
    const business: Business = { ...p?.business, ...sections[step].parse(data) };
    const details = { business, step: Math.max(p?.step ?? 0, step + 1) };
    const change = {
      name: business.name,
      areas: business.areas?.split(",").map((s) => s.trim()) ?? [],
      category: business.category ?? "Unspecified",
      details,
    };
    if (!p) {
      await drizzle(c.db)
        .insert(profiles)
        .values({ org: c.org, managed: true, ...change });
      p = await profile(c);
    }
    ensure(p);
    const withdraw =
      step === 7 && business.visibility !== "MARKETPLACE_VISIBLE" && p.lifecycle === "PUBLISHED";
    return advance(c, p, "Business profile saved", {
      ...change,
      ...(withdraw ? { published: null, optIn: false, private: true, lifecycle: "ACTIVE_PRIVATE" } : {}),
    });
  }
  ensure(p);
  const lifecycle = transition(p.lifecycle, action);
  ensure(lifecycle && (action !== "activate" || (p.step === 8 && complete(p.business) === 100)), 422);
  return advance(c, p, "Supplier " + action, { lifecycle, published: null, private: true, optIn: false });
}
export async function supplierCommand(c: Context, raw: unknown) {
  const { version, payload } = z
    .strictObject({
      type: z.literal("supplier"),
      version: z.int().nonnegative(),
      payload: z.looseObject({ action: z.string() }),
    })
    .parse(raw);
  if (["claim", "restore"].includes(payload.action)) return saveClaim(c, version, payload);
  if (["facility", "resource"].includes(payload.action)) return registerAsset(c, version, payload);
  if (payload.action === "plan") return addPlan(c, version, payload.data);
  if (payload.action === "schedule") return addWindow(c, version, payload.data);
  if (payload.action === "review") return review(c, version, payload);
  if (payload.action === "passport") return savePassport(c, version, payload.options);
  if (["connect", "unlink"].includes(payload.action)) return connect(c, version, payload);
  if (["publish", "unpublish"].includes(payload.action)) return publication(c, version, payload);
  if (payload.action === "moderate") return moderate(c, version, payload);
  return onboarding(c, version, payload);
}
