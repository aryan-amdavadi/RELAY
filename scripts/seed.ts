import { Pool } from "pg";
import { connection } from "../src/server/db/config";
async function seed() {
  const pool = new Pool(connection());
  try {
    await pool.query(
      `insert into "user"(id,name,email) values('relay-fixture','Synthetic fixture','seed@example.invalid') on conflict do nothing`,
    );
    console.info("Synthetic workspace initialized without login or quotations.");
  } finally {
    await pool.end();
  }
}
seed().catch(() => {
  console.error("Seed failed");
  process.exitCode = 1;
});
