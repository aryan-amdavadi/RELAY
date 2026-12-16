import { expect, it, afterAll } from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { pool, close } from "../../src/server/db";
import { connection } from "../../src/server/db/config";
afterAll(close);
it("migrates an empty disposable PostgreSQL database twice", async () => {
  const config = connection();
  if (config.database !== "relay_test" || config.port !== 55433) throw Error("Test only");
  const name = "relay_check_" + crypto.randomUUID().replaceAll("-", "");
  await pool().query("create database " + name);
  const check = new Pool({ ...config, database: name });
  try {
    for (let i = 0; i < 2; i++)
      await migrate(drizzle(check), { migrationsFolder: "src/server/db/migrations" });
    expect(
      (
        await check.query(
          "select count(*)::int n from information_schema.tables where table_schema='public'",
        )
      ).rows[0].n,
    ).toBe(17);
  } finally {
    await check.end();
    if (/^relay_check_[0-9a-f]{32}$/.test(name)) await pool().query("drop database " + name);
  }
});
