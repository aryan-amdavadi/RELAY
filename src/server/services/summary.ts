import type { Context } from "./access";
import { visible, scope } from "./authorization";
export async function options(c: Context) {
  const { rows } = await c.db.query<{ id: string; name: string; personal: string | null }>(
    `select o.id,o.name,o.personal from organization o join membership m on m.org=o.id where m.uid=$1 order by o.name,o.id`,
    [c.uid],
  );
  return rows;
}
export async function recent(c: Context) {
  const { rows } = await c.db.query<{ id: string; title: string; status: string }>(
    `select id,title,status from requirement r where ${visible} order by "updatedAt" desc,id limit 5`,
    scope(c),
  );
  return rows;
}
export async function feed(c: Context, limit = 5, offset = 0) {
  const { rows } = await c.db.query<{ id: string; name: string; kind: string; created: Date }>(
    `select e.id,u.name,e.kind,e.created from activity e left join "user" u on e.actor=u.id
 where e.org=$1 and (e.resource is null or exists(select 1 from requirement r where ${visible} and r.id=e.resource))
 order by e.created desc,e.id limit $3 offset $4`,
    [...scope(c), limit, offset],
  );
  return rows;
}
