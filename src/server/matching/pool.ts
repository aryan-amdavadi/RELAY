import "server-only";
import { eligible, hydrate } from "./sources";
import { ensure, type Context } from "../services/access";
import { seedQuery } from "../intelligence/retrieval";
import { fingerprint } from "../intelligence/dna";
import { order } from "../../domain/matching/engine";
import type { Clock, Filters, Buyer } from "../../domain/matching/contracts";
import { candidate, type Candidate } from "./map";
export function searchSQL(term: string, limit: number) {
  const q = seedQuery(term.trim().length >= 2 ? term.slice(0, 500) : "unclassified");
  // Phase 05 highlights high-recall seeds. Every live publication is also eligible via fallback.
  return {
    text: `with hits as (${q.text}), seeds as materialized (select distinct id from hits)
 select pp.id ${eligible} and pp.schema=1 and jsonb_array_length(pp."publicView"->'claims')>0
 order by (pp.id in (select id from seeds)) desc,pp.id limit $${q.values.length + 1}`,
    values: [...q.values, limit + 1],
  };
}
export async function retrieve(c: Context, term: string, limit: number) {
  const { rows } = await c.db.query<{ id: string }>(searchSQL(term, limit));
  return { ids: [...new Set(rows.map((r) => r.id))].slice(0, limit), truncated: rows.length > limit };
}
export function sorted(items: Candidate[], by: Filters["sort"] = "decision") {
  return [...new Map(items.map((x) => [x.ref, x])).values()].sort(
    (a, b) => (by === "name" ? a.name.localeCompare(b.name) : order(a, b)) || a.ref.localeCompare(b.ref),
  );
}
export async function poolFor(
  c: Context,
  b: Buyer,
  t: Clock,
  limit: number,
  between?: () => Promise<void>,
  inspectPublications?: (items: Awaited<ReturnType<typeof hydrate>>) => void,
) {
  const term = [
    b.product,
    b.material,
    b.personalization,
    ...b.extra.filter((x) => x.field === "method").map((x) => x.value),
  ]
    .filter(Boolean)
    .join(" ");
  const { ids, truncated } = await retrieve(c, term, limit);
  await between?.();
  const publications = await hydrate(c, ids, t);
  ensure(publications.length === ids.length, 409);
  inspectPublications?.(publications);
  const all = sorted(publications.map((p) => candidate(p, b, t)));
  return { all, truncated, ids };
}
export function page(rows: Candidate[], filters: Filters, identity: string, cursor?: string) {
  const tag = fingerprint([identity, filters, rows.map((r) => r.ref)]);
  const offset = cursor ? Number(cursor.split(".")[0]) : 0;
  ensure(!cursor || (cursor === offset + "." + tag && offset % 10 === 0 && offset < rows.length), 409);
  return {
    rows: rows.slice(offset, offset + 10),
    next: offset + 10 < rows.length ? offset + 10 + "." + tag : null,
  };
}
