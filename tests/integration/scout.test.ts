import { it, expect, afterAll } from "vitest";
import { close } from "../../src/server/db";
import { fixture, run } from "./helpers";
import { setup } from "./scout-fixtures";
import { live } from "../../src/server/scout/live";
afterAll(close);
it("refuses disabled, stale, foreign and withdrawn recipients", async () => {
  const { a, s, x, cleanup } = await setup(false);
  const resolve = () => run(a, (c) => live(c, x, new Date()));
  try {
    await expect(resolve()).rejects.toThrow();
    await run(s, (c) =>
      c.db.query("update scout_settings set settings=$2 where org=$1", [c.org, { enabled: true }]),
    );
    expect((await resolve()).row.ref).toBe(x.ref);
    await expect(run(await fixture(), (c) => live(c, x, new Date()))).rejects.toThrow();
    await expect(run(a, (c) => live(c, { ...x, state: "f".repeat(64) }, new Date()))).rejects.toThrow();
  } finally {
    await cleanup();
  }
  await expect(resolve()).rejects.toThrow();
});
