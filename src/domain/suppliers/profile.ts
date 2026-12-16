import { coverage } from "./geography";
import { z } from "zod";
export const label = z.string().trim().min(1).max(140);
export const note = z.string().trim().max(600).default("");
export const visibility = z.enum(["PRIVATE", "WORKSPACE_ONLY", "MARKETPLACE_VISIBLE"]);
export const steps = [
  ["Business identity", "Introduce your business. We keep legal and administrative details private."],
  ["Locations and coverage", "Separate your base from places you serve."],
  ["Products and services", "Describe what a buyer can request."],
  ["Operational capabilities", "List processes you perform. Add detailed claims after activation."],
  ["Order sizes and capacity", "Describe a typical order. Declare dated capacity separately."],
  ["Customization and limits", "Mention exclusions explicitly. Leave missing information unknown."],
  ["Supporting evidence", "Optionally note available proof. Attach documents later in the vault."],
  [
    "Discoverability",
    "A team or marketplace audience lets members see active workspace-only claims once activated. Publishing to buyers always requires separate approval.",
  ],
  ["Review and activate", "Check your answers. Activation is private and grants no verification."],
] as const;
export const sections = [
  z.strictObject({
    name: label,
    legal: note,
    description: label,
    type: label,
    year: z.union([z.literal(""), z.string().regex(/^\d{4}$/)]).default(""),
    website: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(240)]).default(""),
    contact: note,
    admin: label,
    languages: note,
  }),
  z.strictObject({ ...coverage.shape, base: label, areas: label, hours: note }),
  z.strictObject({ category: label, products: label, preferred: note }),
  z.strictObject({ operations: label }),
  z.strictObject({ orders: label, output: note }),
  z.strictObject({ options: note, limits: note }),
  z.strictObject({ proof: note }),
  z.strictObject({ visibility }),
];
export type Business = Record<string, string>;
export function complete(b: Business) {
  return Math.round(
    (100 *
      sections.filter(
        (s) =>
          s.safeParse(
            Object.fromEntries(
              Object.keys(s.shape)
                .filter((k) => k in b)
                .map((k) => [k, b[k]]),
            ),
          ).success,
      ).length) /
      sections.length,
  );
}
export function transition(from: string, action: string) {
  const routes: Record<string, Record<string, string>> = {
    DRAFT: { activate: "ACTIVE_PRIVATE", archive: "ARCHIVED" },
    ACTIVE_PRIVATE: { publish: "PUBLISHED", archive: "ARCHIVED", suspend: "SUSPENDED" },
    PUBLISHED: {
      unpublish: "ACTIVE_PRIVATE",
      publish: "PUBLISHED",
      suspend: "SUSPENDED",
      archive: "ARCHIVED",
    },
    ARCHIVED: { reopen: "DRAFT" },
    SUSPENDED: { reinstate: "ACTIVE_PRIVATE" },
  };
  return routes[from]?.[action] ?? null;
}
export type PortalContext = { org: string; actor: string; version: number };
