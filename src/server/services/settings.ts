import "server-only";
import { z } from "zod";
import { ensure, type Context } from "./access";
import { scope, visible } from "./authorization";
export async function preferences(c: Context) {
  const {
    rows: [row],
  } = await c.db.query(
    'select language,currency,zone,home,"privateDefault" from preferences where uid=$1',
    [c.uid],
  );
  return row;
}
export async function settings(c: Context, action: unknown) {
  const data = z
    .strictObject({
      type: z.literal("settings"),
      name: z.string().trim().min(1).max(80),
      home: z.uuid(),
      zone: z.enum(["Asia/Kolkata", "UTC", "Asia/Dubai"]),
      language: z.enum(["English", "Hindi", "Gujarati"]),
      currency: z.enum(["INR", "USD", "EUR"]),
      privacy: z.enum(["private", "shared"]),
    })
    .parse(action);
  const r = await c.db.query(
    `update preferences set language=$1,currency=$2,zone=$3,home=$4,"privateDefault"=$5,"updatedAt"=now()
 where uid=$6 and exists(select 1 from membership where org=$4 and uid=$6)`,
    [data.language, data.currency, data.zone, data.home, data.privacy === "private", c.uid],
  );
  ensure(r.rowCount);
  await c.db.query('update "user" set name=$1,"updatedAt"=now() where id=$2', [data.name, c.uid]);
  await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Preferences updated')", scope(c));
  return { ok: true };
}
export async function exportData(c: Context) {
  const result = await c.db.query(
    `select r.id,r.status,r.title,r.private,r."createdAt",d.body,
 (select json_agg(v.snapshot order by v.number) from revision v where v.brief=r.id and v.org=r.org) revisions
 from requirement r left join draft d on d.org=r.org and d.brief=r.id where ${visible} and r.creator=$2`,
    scope(c),
  );
  await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Personal export')", scope(c));
  return {
    name: c.name,
    email: c.email,
    preferences: await preferences(c),
    org: c.org,
    requirements: result.rows,
    intelligence: (
      await c.db.query(
        "select task,provider,model,created,input,output,status,estimate,pricing from ai_usage where org=$1 and actor=$2 order by created desc",
        scope(c),
      )
    ).rows,
  };
}
export async function erase(c: Context) {
  await c.db.query("select org from membership where uid=$1 order by org for update", [c.uid]);
  const owned = await c.db.query(
    "select 1 from membership m join organization o on o.id=m.org where m.uid=$1 and role='OWNER' and o.personal is null",
    [c.uid],
  );
  ensure(!owned.rowCount, 409);
  await c.db.query("delete from invitation where email=$1 or sender=$2", [c.email, c.uid]);
  await c.db.query("delete from requirement where creator=$1 and private", [c.uid]);
  await c.db.query('delete from "user" where id=$1', [c.uid]);
  return { ok: true };
}
