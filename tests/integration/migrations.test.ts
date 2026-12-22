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
    ).toBe(53);
    expect(
      (await check.query("select count(*)::int n from drizzle.__drizzle_migrations")).rows[0].n,
    ).toBe(19);
  } finally {
    await check.end();
    if (/^relay_check_[0-9a-f]{32}$/.test(name)) await pool().query("drop database " + name);
  }
});
it.each([3, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18])(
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
      ).toBe(
        count >= 16 ? 46 : count === 15 ? 44 : count === 3
          ? 17
          : count === 5
            ? 27
            : count === 8
              ? 30
              : count === 9
                ? 32
                : count === 14
                  ? 43
                  : count === 13
                    ? 42
                    : count === 12
                      ? 41
                      : 40,
      );
      await check.query(
        "insert into organization(id,name) values ('test','Test'); insert into supplier(id,org,name,category,areas) values ('fixture','test','Old fixture','Paper','{}')",
      );
      if (count >= 10)
        await check.query(`
insert into organization(id,name) values('buyer','Synthetic');
insert into requirement(id,org,title,category,quantity,request) values('brief','buyer','Test','Boxes','150','req');
insert into revision(org,brief,number,snapshot,origin,changed) values('buyer','brief',1,'{}','Test','{}');
insert into confirmation(org,brief,number) values('buyer','brief',1);
insert into passport(org,profile,version,snapshot,"publicView") values('test','fixture',1,'{}','{}');
insert into inquiry(id,org,brief,number,recipient,profile,publication,campaign,target) values('thread','buyer','brief',1,'test','fixture',1,'Old','{}');
insert into inquiry_revision(inquiry,revision,dna,digest,disclosure) values('thread',1,'{}','old','old');
insert into inquiry_response(inquiry,revision,number,payload,request) values('thread',1,1,'{"quote":{"base":100,"shipping":null}}','legacy');`);
      if(count>=16){
        await check.query(`insert into "user"(id,name,email) values ('actor','Test','buyer@example.test');
          insert into discovery_objective(id,org,brief,number,actor,revision,request,digest,body)
          values('goal','buyer','brief',1,'actor',1,'first','fixture','{}')`);
      }
      await migrate(drizzle(check), { migrationsFolder: src });
      expect((await check.query("select id from watch")).rowCount).toBe(0);
      expect((await check.query("select id from occurrence")).rowCount).toBe(0);
      expect((await check.query("select indexname from pg_indexes where indexname in ('watch_due','queue_due','queue_recovery','one_open_occurrence')")).rowCount).toBe(4);
      if(count>=16){
        await check.query(`insert into discovery_objective(id,org,brief,number,actor,revision,request,digest,body)
          values('goal','buyer','brief',1,'actor',2,'second','fixture','{}')`);
        expect((await check.query("select revision from discovery_objective order by revision")).rows).toEqual([{revision:1},{revision:2}]);
      }
      if (count >= 10) {
        const sql =
          "insert into negotiation_run(org,brief,number,inquiry,response,session,revision,request,digest,stamp,body) values('buyer','brief',1,'thread',1,'session',1,'unique','hash','pin','{}')";
        await check.query(sql);
        await expect(check.query(sql)).rejects.toMatchObject({ code: "23505" });
        await expect(
          check.query(sql.replace("'thread',1", "'thread',3").replace("'unique'", "'missing'")),
        ).rejects.toMatchObject({ code: "23503" });
      }
      if (count >= 12) {
        await check.query(
          "insert into coalition_plan(org,brief,number,revision,lifecycle,digest,body) values ('buyer','brief',1,1,'reviewed','synthetic','{}')",
        );
        const sql =
          "insert into simulation_run(org,brief,number,plan,revision,request,stamp,digest,body) values ('buyer','brief',1,1,1,'retry','fixture','test','{}')";
        const tx = await check.connect();
        try {
          await tx.query("begin");
          await tx.query(sql);
          await tx.query("rollback");
        } finally {
          tx.release();
        }
        await check.query(sql);
        await expect(check.query(sql)).rejects.toMatchObject({ code: "23505" });
        await expect(check.query(sql.replace("'buyer'", "'test'"))).rejects.toMatchObject({
          code: "23503",
        });
        const insert =
          "insert into alternative_run(org,brief,number,plan,revision,request,stamp,digest,body) values ('buyer','brief',1,1,1,'abc','stamp','digest','{}')";
        await check.query(insert);
        await expect(check.query(insert)).rejects.toMatchObject({ code: "23505" });
        await expect(check.query(insert.replace("'buyer'", "'test'"))).rejects.toMatchObject({
          code: "23503",
        });
        await check.query("delete from coalition_plan where digest='synthetic'");
        expect((await check.query("select revision from alternative_run")).rowCount).toBe(0);
        expect((await check.query("select revision from simulation_run")).rows).toHaveLength(0);
      }
      if (count >= 10) {
        expect((await check.query("select scope from inquiry where id='thread'")).rows[0].scope).toBe(
          "whole",
        );
        await expect(
          check.query(
            "insert into coalition_plan(org,brief,number,revision,lifecycle,digest,body) values ('test','brief',1,1,'reviewed','wrong','{}')",
          ),
        ).rejects.toMatchObject({ code: "23503" });
        expect((await check.query("select payload from inquiry_response")).rows).toEqual([
          { payload: { quote: { base: 100, shipping: null } } },
        ]);
        await expect(
          check.query(
            "insert into inquiry_response(inquiry,revision,number,payload,request) values('thread',2,2,'{}','bad')",
          ),
        ).rejects.toMatchObject({ code: "23503" });
        const client = await check.connect();
        try {
          await client.query("begin");
          const insert =
            "insert into inquiry_event(inquiry,revision,kind,side,audience,body) values('thread',1,'OFFER_RECHECK','buyer','buyer','{\"key\":\"same\"}')";
          await client.query(insert);
          await expect(client.query(insert)).rejects.toMatchObject({ code: "23505" });
        } finally {
          await client.query("rollback");
          client.release();
        }
        expect((await check.query("select id from inquiry_event")).rowCount).toBe(0);
      }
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
