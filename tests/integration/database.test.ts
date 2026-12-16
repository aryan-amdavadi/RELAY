import { it, expect, afterAll } from "vitest";
import { connection } from "../../src/server/db/config";
import { pool, close } from "../../src/server/db";
afterAll(close);
it("isolates the test cluster", async () => {
  expect(() => connection("dev")).toThrow();
  expect(() => connection("production")).toThrow();
  expect((await pool().query("select current_database() as db")).rows[0].db).toBe("relay_test");
});
it("applies tenant constraints and high precision budget storage", async () => {
  const columns = await pool().query(
    "select data_type from information_schema.columns where table_name='requirement' and column_name='budget'",
  );
  expect(columns.rows[0].data_type).toBe("bigint");
  await expect(
    pool().query("insert into draft(org,brief,body) values ('absent','absent','synthetic')"),
  ).rejects.toMatchObject({ code: "23503" });
});
