import "server-only";
import { type Context, ensure } from "./access";
import { current, advance } from "./portal";
import { versions } from "./passport";
import { transition } from "../../domain/suppliers/profile";
import { z } from "zod";
export const withdrawal = { published: null, optIn: false, private: true, lifecycle: "ACTIVE_PRIVATE" };
export async function publication(c: Context, v: number, a: Record<string, unknown>) {
  const p = await current(c, v);
  const action = z.enum(["publish", "unpublish"]).parse(a.action);
  const lifecycle = transition(p.lifecycle, action);
  ensure(lifecycle, 422);
  if (action === "unpublish") return advance(c, p, "Passport unpublished", withdrawal);
  ensure(p.business.visibility === "MARKETPLACE_VISIBLE" && a.approved === true);
  const [saved] = await versions(c, p);
  ensure(saved?.version === v && saved.view.claims.length > 0, 422);
  return advance(c, p, "Approved passport published", {
    lifecycle,
    published: v,
    optIn: true,
    private: false,
  });
}
// Only explicit internal declarations may be shown without manager access.
export async function internalCatalog(c: Context) {
  ensure(!c.personal);
  const { rows } = await c.db.query<{
    name: string;
    description: string;
    process: string;
    materials: string[];
    support: string;
    min: number | null;
    max: number | null;
    unit: string;
    expires: Date | null;
  }>(
    `select p.name,p.details->'business'->>'description' description,k.process,k.materials,k.min,k.max,k.unit,k.expires,k.spec->>'support' support
from supplier p join capability k on k.org=p.org and k.profile=p.id
where p.org=$1 and p.managed and p.lifecycle in ('ACTIVE_PRIVATE','PUBLISHED')
and p.details->'business'->>'visibility' in ('WORKSPACE_ONLY','MARKETPLACE_VISIBLE')
and k.spec->>'visibility'='WORKSPACE_ONLY' and k.spec->>'status'='ACTIVE'
order by k.process,k.id limit 100`,
    [c.org],
  );
  return rows;
}
