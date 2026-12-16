import "server-only";
import { z } from "zod";
import { resource } from "../services/authorization";
import { ensure, type Context } from "../services/access";
import { intentSchema } from "../../domain/intent/schemas";
import { units } from "../../domain/capabilities/taxonomy";
import { coverage } from "../../domain/suppliers/geography";
import { atDate } from "../../domain/suppliers/passport";
import { intentDNA, fingerprint } from "../intelligence/dna";
import { publishedDNA } from "../intelligence/capability-dna";
import { access, type Clock } from "../../domain/matching/contracts";

const str = z.string();
const labels = z.array(str);
const support = z.enum(["SUPPORTED", "UNSUPPORTED", "CONDITIONAL", "UNKNOWN"]);
const date = z.iso.datetime();
const claim = z.object({
  name: str,
  process: str,
  category: str,
  products: labels,
  materials: labels,
  min: z.int().positive().nullable(),
  max: z.int().positive().nullable(),
  unit: z.enum(units),
  customization: labels,
  personalization: support,
  support,
  limits: labels,
  conditions: str,
  execution: z.enum(["IN_HOUSE", "SUBCONTRACTED", "UNKNOWN"]),
  lead: str,
  observed: date,
  expiry: date.nullable(),
  availability: str,
  validThrough: date,
  zone: str,
  evidence: z.array(z.object({ scope: str, state: str, until: date })),
});
const view = z.object({
  name: str,
  revision: z.int().positive(),
  updated: date,
  regions: labels,
  coverage: coverage.optional(),
  claims: z.array(claim),
  description: str.default(""),
  machines: labels.default([]),
  contact: str.default(""),
});
export async function confirmed(
  c: Context,
  id: string,
  revision: number,
  version: number,
  edit: boolean,
) {
  const r = await resource(c, id, edit ? version : undefined);
  ensure(r.version === version && r.revision === revision && r.status === "CONFIRMED", 409);
  const {
    rows: [v],
  } = await c.db.query(
    "select snapshot from revision join confirmation using(org,brief,number) where org=$1 and brief=$2 and number=$3 and schema=1",
    [c.org, id, revision],
  );
  const i = intentSchema.safeParse(v?.snapshot);
  ensure(
    i.success &&
      i.data.ready &&
      i.data.confirmed &&
      i.data.id === id &&
      i.data.revision === revision &&
      i.data.constraints.length &&
      i.data.constraints.every((f) => f.confirmed),
    409,
  );
  return { intent: i.data, dna: intentDNA(i.data) };
}
export const eligible = `from supplier s join passport pp on pp.org=s.org and pp.profile=s.id and pp.version=s.published
 where s.managed and s.lifecycle='PUBLISHED' and s."optIn" and not s.private`;
export const publicRef = (profile: string) => fingerprint(["published supplier", profile]);
export type Row = {
  profile: string;
  publication: string;
  version: number;
  schema: number;
  view: unknown;
};
export function resolve(row: Row, clock: Clock) {
  const parsed = view.safeParse(row.view);
  ensure(row.schema === 1 && parsed.success && row.version === parsed.data.revision, 409);
  const v = parsed.data;
  const visible = access({
    ...clock,
    buyerCanRead: true,
    confirmed: true,
    marketplaceVisible: true,
    suspended: false,
    publicationCurrent: v.revision === row.version,
  });
  ensure(visible === "ALLOW", 409);
  const { name, regions, coverage, claims } = atDate(v, new Date(clock.asOf));
  return {
    ref: publicRef(row.profile),
    version: row.version,
    name,
    regions,
    coverage,
    claims,
    dna: publishedDNA(row.profile, v).fingerprint,
  };
}
export type Publication = ReturnType<typeof resolve>;
export async function hydrate(c: Context, ids: string[], clock: Clock) {
  const { rows } = await c.db.query<Row>(
    `select s.id profile,pp.id publication,pp.version,pp.schema,pp."publicView" as view ${eligible} and pp.id=any($1::text[]) order by s.id for share of s,pp`,
    [ids],
  );
  return rows.map((r) => resolve(r, clock));
}
