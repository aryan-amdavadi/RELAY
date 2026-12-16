import "server-only";
import { z } from "zod";
import { units } from "../../domain/capabilities/taxonomy";
import { intervals } from "../../domain/evidence/freshness";
import type { Passport } from "../../domain/suppliers/passport";
import type { Context } from "./access";
const term = z.string().trim().max(140).default("");
export const filters = z
  .strictObject({
    name: term,
    process: term,
    category: term,
    material: term,
    product: term,
    region: term,
    customization: term,
    quantity: z.union([z.literal(""), z.coerce.number().int().positive().max(999999999)]).default(""),
    unit: z.enum(["", ...units]).default(""),
    support: z.enum(["", "SUPPORTED", "UNSUPPORTED", "CONDITIONAL", "UNKNOWN"]).default(""),
    evidence: z
      .enum([
        "",
        "SELF_DECLARED",
        "DOCUMENT_SUPPORTED",
        "INDEPENDENTLY_VERIFIED",
        "HISTORICAL_FULFILLMENT",
        "DISPUTED",
        "EXPIRED",
        "UNKNOWN",
      ])
      .default(""),
    availability: z
      .enum([
        "",
        "Unknown",
        "Available by declaration",
        "Partially committed",
        "Fully committed",
        "Unavailable",
      ])
      .default(""),
    freshness: z.enum(["", "CURRENT", "UNKNOWN", "REVIEW_DUE", "STALE", "EXPIRED"]).default(""),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .refine((x) => !x.quantity || !!x.unit);
export function searchQuery(raw: unknown, now = new Date()) {
  const q = filters.parse(raw);
  const values: unknown[] = [now.toISOString()];
  const bind = (value: unknown) => "$" + values.push(value);
  const rules = ["true"];
  const mark = "$1::timestamptz";
  const freshness = `case when (k->>'expiry')::timestamptz<=${mark} then 'EXPIRED'
when (k->>'observed')::timestamptz>${mark} or k->>'observed' is null then 'UNKNOWN'
when (k->>'observed')::timestamptz<=${mark}-interval '${2 * intervals.claim} days' then 'STALE'
when (k->>'observed')::timestamptz<=${mark}-interval '${intervals.claim} days' or (k->>'expiry')::timestamptz<${mark}+interval '7 days' then 'REVIEW_DUE' else 'CURRENT' end`;
  // A single correlated claim must satisfy all requested predicates.
  const has = (key: string, v: string) =>
    `exists(select 1 from jsonb_array_elements_text(k->'${key}') f where lower(f)=lower(${bind(v)}))`;
  if (q.name) rules.push(`strpos(lower(v->>'name'),lower(${bind(q.name)}))>0`);
  if (q.region)
    rules.push(
      `exists(select 1 from jsonb_array_elements_text(v->'regions') f where lower(f)=lower(${bind(q.region)}))`,
    );
  for (const key of ["process", "category", "support", "unit"] as const)
    if (q[key]) rules.push(`lower(k->>'${key}')=lower(${bind(q[key])})`);
  if (q.product) rules.push(has("products", q.product));
  for (const [key, v] of [
    ["materials", q.material],
    ["customization", q.customization],
  ])
    if (v) rules.push(has(key, v), "not " + has("limits", v));
  if (q.quantity || q.material || q.customization || q.product)
    rules.push("k->>'support'='SUPPORTED' and k->>'conditions'='' and (" + freshness + ")='CURRENT'");
  if (q.quantity) rules.push(`${bind(q.quantity)}::int between (k->>'min')::int and (k->>'max')::int`);
  if (q.evidence)
    rules.push(
      `exists(select 1 from jsonb_array_elements(k->'evidence') e where (case when (e->>'until')::timestamptz<=${mark} then 'EXPIRED' else e->>'state' end)=${bind(q.evidence)})`,
    );
  if (q.availability)
    rules.push(
      `(case when (k->>'validThrough')::timestamptz>${mark} and (${freshness})='CURRENT' then k->>'availability' else 'Unknown' end)=${bind(q.availability)}`,
    );
  if (q.freshness) rules.push("(" + freshness + ")=" + bind(q.freshness));
  return {
    text: `select v as view from supplier s join passport pp on pp.org=s.org and pp.profile=s.id and pp.version=s.published
cross join lateral (select pp."publicView" v) approved
where s.managed and s.lifecycle='PUBLISHED' and s."optIn" and not s.private and ${mark} is not null
and exists(select 1 from jsonb_array_elements(v->'claims') k where ${rules.join(" and ")})
order by lower(v->>'name'),pp.id limit 11 offset ${bind((q.page - 1) * 10)}`,
    values,
  };
}
export async function discover(c: Context, raw: unknown) {
  const { rows } = await c.db.query<{ view: Passport }>(searchQuery(raw));
  return { results: rows.slice(0, 10).map((r) => r.view), more: rows.length > 10 };
}
