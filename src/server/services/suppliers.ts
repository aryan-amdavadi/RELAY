import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { evidenceAt, supplierInput } from "../../domain/procurement/suppliers";
import { manager } from "../../domain/workspaces/policy";
import { capabilities, profiles, evidence } from "../db/schema";
import { type Context, ensure, event } from "./access";
export async function register(c: Context, raw: unknown) {
  ensure(manager(c.role));
  const { capability: spec, evidence: proof, ...profile } = supplierInput.parse(raw);
  const db = drizzle(c.db);
  const [supplier] = await db
    .insert(profiles)
    .values({ ...profile, org: c.org })
    .returning({ id: profiles.id });
  const [item] = await db
    .insert(capabilities)
    .values({
      ...spec,
      org: c.org,
      profile: supplier.id,
      observed: new Date(spec.observed),
      expires: new Date(spec.expires),
    })
    .returning({ id: capabilities.id });
  await db
    .insert(evidence)
    .values({
      ...proof,
      org: c.org,
      capability: item.id,
      observed: new Date(proof.observed),
      expires: new Date(proof.expires),
    });
  await event(c, "Supplier evidence recorded");
  return supplier.id;
}
export async function capabilityRecords(c: Context, id: string, now = new Date()) {
  ensure(manager(c.role));
  const { rows } = await c.db.query(
    `select p.name,k.*,e.kind,e.observed as seen,e.expires as expiry from supplier p
 join capability k on k.profile=p.id and k.org=p.org
 join evidence e on e.capability=k.id and e.org=k.org
 where p.org=$1 and p.id=$2`,
    [c.org, id],
  );
  return rows.map((r) => ({
    ...r,
    state: evidenceAt(evidenceAt(r.kind, r.seen, r.expiry, now), r.observed, r.expires, now),
    availability: "UNKNOWN",
  }));
}
