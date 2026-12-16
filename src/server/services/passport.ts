import "server-only";
import { publishedDNA } from "../intelligence/capability-dna";
import { coverage } from "../../domain/suppliers/geography";
import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { type Context } from "./access";
import { advance, current, type Profile } from "./portal";
import { planning } from "./planning";
import { proofs } from "./vault";
import { passports } from "../db/schema";
import { summary, preferences, type Passport, type Options } from "../../domain/suppliers/passport";
import { proofStatus, freshness, intervals } from "../../domain/evidence/freshness";
import { availability } from "../../domain/capacity/calendar";
export async function generate(c: Context, p: Profile, options: Options, now = new Date()) {
  const { items, resources, locations, entries, windows, zone, today } = await planning(c, p);
  const records = await proofs(c, p);
  const business = p.business;
  const claims = items
    .filter((i) => i.spec.status === "ACTIVE" && i.spec.visibility === "MARKETPLACE_VISIBLE")
    .map((i) => {
      const recent = [...entries, ...windows]
        .filter((a) => a.capability === i.id && a.from <= today && a.to >= today)
        .every(
          (a) =>
            freshness({ observed: new Date(a.observed), expires: null }, now, intervals.availability) ===
            "CURRENT",
        );
      const state = recent ? availability(entries, windows, i.id, i.version, today) : "Unknown";
      return {
        ...summary(i.spec),
        observed: i.observed.toISOString(),
        expiry: i.expires?.toISOString() ?? null,
        availability: options.includes("availability") ? state : "Unknown",
        zone: options.includes("availability") ? zone : "",
        validThrough: new Date(
          now.getTime() +
            Math.min(
              3600000,
              Date.parse(today + "T23:59:59Z") -
                Date.parse(today + "T" + now.toLocaleTimeString("en-GB", { timeZone: zone }) + "Z"),
            ),
        ).toISOString(),
        evidence: options.includes("evidence")
          ? records
              .filter((r) => r.capability === i.id && r.revision === i.version)
              .map((r) => {
                const { state, until } = proofStatus(r, now);
                return { scope: r.scope, state, until };
              })
          : [],
      };
    });
  const publicView: Passport = {
    revision: p.version + 1,
    updated: now.toISOString(),
    name: p.name,
    description: business.description,
    contact: options.includes("contact") ? business.contact : "",
    coverage: options.includes("regions")
      ? coverage.parse(Object.fromEntries(Object.keys(coverage.shape).map((k) => [k, business[k]])))
      : undefined,
    regions: options.includes("regions") ? p.areas : [],
    machines: options.includes("machines") ? resources.map((m) => m.details.kind) : [],
    claims,
  };
  return {
    publicView,
    snapshot: {
      revision: p.version + 1,
      business,
      claims: items.map((i) => i.spec),
      resources: resources.map((r) => r.details),
      locations: locations.map((r) => r.details),
      entries,
      windows,
      evidence: records.map((r) => ({ ...r, ...proofStatus(r, now) })),
      options,
    },
  };
}
export async function savePassport(c: Context, v: number, raw: unknown) {
  const p = await current(c, v);
  const views = await generate(c, p, preferences.parse(raw));
  await drizzle(c.db)
    .insert(passports)
    .values({
      ...views,
      dna: publishedDNA(p.id, views.publicView),
      version: v + 1,
      actor: c.uid,
      org: c.org,
      profile: p.id,
    });
  return advance(c, p, "Passport revision saved");
}
export async function versions(c: Context, p: Profile) {
  const locked = await current(c, p.version);
  const rows = await drizzle(c.db)
    .select({ version: passports.version, created: passports.created, view: passports.publicView })
    .from(passports)
    .where(and(eq(passports.org, c.org), eq(passports.profile, locked.id)))
    .orderBy(desc(passports.version))
    .limit(20);
  return rows.map((r) => ({ ...r, view: r.view as Passport }));
}
