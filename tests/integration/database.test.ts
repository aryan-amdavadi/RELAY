import {it,expect,afterAll} from "vitest";
import {connection} from "../../src/server/db/config";
import {pool,close} from "../../src/server/db";
afterAll(close);
it("isolates the test cluster",async()=>{
  expect(()=>connection("dev")).toThrow();
  expect(()=>connection("production")).toThrow();
  expect((await pool().query("select current_database() as db")).rows[0].db).toBe("relay_test");
});
