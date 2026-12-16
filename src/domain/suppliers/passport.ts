import { z } from "zod";
import type { Claim } from "../capabilities/schema";
import { list } from "../capabilities/schema";
import { taxonomy } from "../capabilities/taxonomy";
import { freshness } from "../evidence/freshness";
export const choices = ["contact", "regions", "evidence", "availability", "machines"] as const;
export const preferences = z.array(z.enum(choices)).max(5);
export type Options = z.infer<typeof preferences>;
export function summary(s: Claim) {
  const t = taxonomy.find((k) => k.id === s.taxonomy);
  return {
    name: s.name,
    process: t?.name ?? s.name,
    category: t?.category ?? "Custom",
    products: list(s.products),
    materials: list(s.materials),
    min: Number(s.min) || null,
    max: Number(s.max) || null,
    unit: s.unit,
    customization: list(s.customization),
    personalization: s.personalization,
    support: s.support,
    limits: list(s.exclusions),
    conditions: s.conditions,
    execution: s.execution,
    lead: s.lead,
  };
}
export type PublicClaim = ReturnType<typeof summary> & {
  observed: string;
  expiry: string | null;
  availability: string;
  validThrough: string;
  zone: string;
  evidence: { scope: string; state: string; until: string }[];
};
export type Passport = {
  revision: number;
  updated: string;
  name: string;
  description: string;
  regions: string[];
  coverage?: Record<string, string>;
  contact: string;
  machines: string[];
  claims: PublicClaim[];
};
export function atDate(view: Passport, now: Date) {
  return {
    ...view,
    claims: view.claims.map((r) => {
      const fresh = freshness(
        { observed: new Date(r.observed), expires: r.expiry ? new Date(r.expiry) : null },
        now,
      );
      return {
        ...r,
        fresh,
        availability:
          now.toISOString() >= r.validThrough || fresh !== "CURRENT" ? "Unknown" : r.availability,
        evidence: r.evidence.map((e) => ({
          ...e,
          state: e.until <= now.toISOString() ? "EXPIRED" : e.state,
        })),
      };
    }),
  };
}
export function changed(a: Passport, b: Passport) {
  return (Object.keys(a) as (keyof Passport)[]).filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
  );
}
