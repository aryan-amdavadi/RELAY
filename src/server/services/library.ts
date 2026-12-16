import { z } from "zod";
import type { Context } from "./access";
import { categories } from "../../domain/procurement/categories";
import { lifecycle } from "../db/schema";
import { scope, visible } from "./authorization";
const order = {
  updated: 'r."updatedAt" desc',
  created: 'r."createdAt" desc',
  budget: "r.budget asc nulls last",
  arrival: "r.deadline asc nulls last",
};
const filters = z.strictObject({
  type: z.literal("list"),
  query: z.string().trim().max(120),
  category: z.union([z.literal(""), z.enum(categories)]),
  status: z.union([z.literal(""), z.enum(lifecycle.enumValues)]),
  sort: z.enum(orderKeys()),
  page: z.int().min(1).max(100000),
});
function orderKeys() {
  return Object.keys(order) as (keyof typeof order)[];
}
export async function library(c: Context, raw: unknown) {
  const f = filters.parse(raw);
  const { rows } = await c.db.query(
    `select r.id,r.title,r.category,r.status,r.quantity,r.private,r."updatedAt",u.name,
 v.snapshot->'fields'->'budget'->>'value' price,v.snapshot->'fields'->'deadline'->>'value' arrival,v.snapshot->>'ready' ready
 from requirement r left join "user" u on r.creator=u.id
 left join draft d on d.brief=r.id and d.org=r.org
 left join revision v on v.org=r.org and v.brief=r.id and v.number=r.revision and d.body is null
 where ${visible} and ($3='' or r.status::text=$3) and ($4='' or r.category=$4)
 and ($5='' or strpos(lower(r.title||' '||coalesce(d.body,v.snapshot->>'original','')),lower($5))>0)
 order by ${order[f.sort]},r.id limit 11 offset $6`,
    [...scope(c), f.status, f.category, f.query, (f.page - 1) * 10],
  );
  return { more: rows.length > 10, items: rows.slice(0, 10) };
}
