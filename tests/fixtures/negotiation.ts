import { pool, close } from "../../src/server/db";
import { commercial } from "../integration/negotiation-fixture";
import { once } from "node:events";
import assert from "node:assert/strict";
async function main() {
  const email = process.argv[2];
  assert.equal(process.env.RELAY_TARGET, "test");
  assert.match(email, /^[a-f0-9-]{36}@example\.test$/);
  const { rows } = await pool().query(
    'select u.id uid,s.id sid,u.email from "user" u join session s on u.id=s."userId" where u.email=$1 and current_database()=\'relay_test\'',
    [email],
  );
  assert.equal(rows.length, 1);
  const t = await commercial(true, rows[0]);
  try {
    process.stdin.resume();
    console.log(JSON.stringify(t.ref));
    await once(process.stdin, "end");
  } finally {
    await t.cleanup();
  }
}
process.exitCode = 1;
main()
  .finally(close)
  .then(() => {
    process.exitCode = 0;
  })
  .catch(() => console.error("Synthetic test setup failed"));
