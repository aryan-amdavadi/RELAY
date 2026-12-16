import { pool } from "../../src/server/db";
import { workspace, type Identity, type Context } from "../../src/server/services/access";
export async function fixture() {
  const uid = crypto.randomUUID(),
    sid = crypto.randomUUID(),
    email = uid + "@example.test";
  await pool().query('insert into "user"(id,name,email,"emailVerified") values($1,$2,$3,true)', [
    uid,
    "Synthetic",
    email,
  ]);
  await pool().query(
    'insert into session(id,"userId",token,"expiresAt") values($1,$2,$3,now()+interval \'1 day\')',
    [sid, uid, crypto.randomUUID()],
  );
  return { uid, sid, email };
}
export function run<T>(id: Identity, fn: (c: Context) => Promise<T>) {
  return workspace(id, null, fn);
}
