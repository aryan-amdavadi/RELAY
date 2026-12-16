import { expect, it, afterAll } from "vitest";
import { mkdtemp, mkdir, writeFile, readFile, copyFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
    ).toBe(40);
    expect(
      (await check.query("select count(*)::int n from drizzle.__drizzle_migrations")).rows[0].n,
    ).toBe(10);
  } finally {
    await check.end();
    if (/^relay_check_[0-9a-f]{32}$/.test(name)) await pool().query("drop database " + name);
  }
});
it.each([3, 5, 8, 9])(
  "upgrades %i migrations without publishing or losing an existing supplier",
  async (count) => {
    const config = connection();
    if (config.database !== "relay_test" || config.port !== 55433) throw Error("Test only");
    const name = "relay_upgrade_" + crypto.randomUUID().replaceAll("-", "");
    const folder = await mkdtemp(join(tmpdir(), "relay-upgrade-"));
    const src = "src/server/db/migrations";
    await pool().query("create database " + name);
    const check = new Pool({ ...config, database: name });
    try {
      const journal = JSON.parse(await readFile(src + "/meta/_journal.json", "utf8"));
      journal.entries = journal.entries.slice(0, count);
      await mkdir(folder + "/meta");
      await writeFile(folder + "/meta/_journal.json", JSON.stringify(journal));
      for (const { tag } of journal.entries)
        await copyFile(src + "/" + tag + ".sql", folder + "/" + tag + ".sql");
      await migrate(drizzle(check), { migrationsFolder: folder });
      expect(
        (
          await check.query(
            "select count(*)::int n from information_schema.tables where table_schema='public'",
          )
        ).rows[0].n,
      ).toBe(count === 3 ? 17 : count === 5 ? 27 : count === 8 ? 30 : 32);
      await check.query(
        "insert into organization(id,name) values ('test','Test'); insert into supplier(org,name,category,areas) values ('test','Old fixture','Paper','{}')",
      );
      await migrate(drizzle(check), { migrationsFolder: src });
      expect((await check.query("select name,managed,published from supplier")).rows).toEqual([
        { name: "Old fixture", managed: false, published: null },
      ]);
    } finally {
      await check.end();
      if (/^relay_upgrade_[0-9a-f]{32}$/.test(name)) await pool().query("drop database " + name);
      await rm(folder, { recursive: true });
    }
  },
);
