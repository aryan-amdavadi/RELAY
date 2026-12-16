import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { record } from "../../domain/evidence/input";
import { evidence } from "../db/schema";
import { type Context, ensure } from "./access";
import { advance, current, profile, type Profile } from "./portal";
import { inventory } from "./resources";
import { vault, digest, validatePNG } from "../storage/vault";
export async function attach(c: Context, v: number, raw: unknown, file: File, key: string) {
  const p = await current(c, v),
    r = record.parse(raw);
  const { items, resources } = await inventory(c, p);
  const item = items.find((i) => i.id === r.capability);
  ensure(item && (!r.machine || resources.some((m) => m.id === r.machine && m.capability === item.id)));
  ensure(new Date(r.observed) <= new Date(), 422);
  const data = Buffer.from(await file.arrayBuffer());
  validatePNG(file.name, file.type, data);
  const [row] = await drizzle(c.db)
    .insert(evidence)
    .values({
      org: c.org,
      capability: r.capability,
      observed: new Date(r.observed),
      expires: new Date(r.expires),
      fileKey: key,
      digest: digest(data),
      scope: r.scope,
      revision: item.version,
      kind: "SELF_DECLARED",
      source: r.source,
      method: "Supplier upload",
      metadata: r,
    })
    .returning({ id: evidence.id });
  await advance(c, p, "Private evidence submitted");
  await vault.put(key, data);
  return row.id;
}
export async function proofs(c: Context, p: Profile) {
  const actual = await profile(c);
  ensure(actual?.id === p.id);
  return (
    await c.db.query<{
      id: string;
      scope: string;
      capability: string;
      revision: number;
      kind: string;
      review: string;
      expires: Date;
      observed: Date;
      version: number;
      metadata: ReturnType<typeof record.parse>;
    }>(
      "select e.id,e.scope,e.capability,e.revision,e.kind,e.review,e.expires,e.observed,e.metadata,k.version from evidence e join capability k on k.org=e.org and k.id=e.capability where e.org=$1 and k.profile=$2 order by e.observed desc",
      [c.org, p.id],
    )
  ).rows;
}
export async function download(c: Context, id: string) {
  const p = await profile(c);
  ensure(p);
  const {
    rows: [file],
  } = await c.db.query(
    'select e."fileKey",e.digest from evidence e join capability k on k.org=e.org and k.id=e.capability where e.id=$1 and e.org=$2 and k.profile=$3',
    [id, c.org, p.id],
  );
  ensure(file?.fileKey);
  const data = await vault.read(file.fileKey);
  ensure(file.digest === digest(data));
  return data;
}
