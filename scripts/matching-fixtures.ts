import { close, pool } from "../src/server/db";
import type { Context } from "../src/server/services/access";
export { insert, projection, instant } from "../tests/fixtures/publications";
export async function isolated(run: (c: Context) => Promise<void>) {
  if (process.env.RELAY_TARGET !== "test") throw Error("Test target required");
  const db = await pool().connect();
  try {
    if ((await db.query("select current_database() n")).rows[0].n !== "relay_test") throw Error();
    await db.query("begin");
    for (const name of ["supplier", "passport", "match_run", "shortlist"])
      await db.query(
        "create temp table " + name + " (like public." + name + " including all) on commit drop",
      );
    const uid = crypto.randomUUID();
    await run({
      db,
      org: crypto.randomUUID(),
      uid,
      sid: "fixture",
      role: "OWNER",
      email: "synthetic@example.test",
      name: "Offline",
      personal: true,
      verified: true,
    });
  } finally {
    await db.query("rollback");
    db.release();
    await close();
  }
}
