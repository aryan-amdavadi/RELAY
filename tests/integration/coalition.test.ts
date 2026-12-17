import { it, expect, afterAll } from "vitest";
import { close } from "../../src/server/db";
import { fixture, run } from "./helpers";
import { setup } from "./scout-fixtures";
import { context, verify } from "../../src/server/coalition/context";
afterAll(close);
it("derives only an authorized confirmed graph and rechecks publication", async () => {
  const { a, s, x, cleanup } = await setup();
  const raw = { id: x.id };
  const other = await fixture();
  try {
    for (const user of [s, other]) await expect(run(user, (c) => context(c, raw))).rejects.toThrow();
    await expect(run(a, (c) => context(c, { ...raw, source: x.ref }))).rejects.toThrow();
    const src = await run(a, (c) => context(c, raw));
    expect(src.options.some((o) => o.supplier === x.ref)).toBe(true);
    expect(() => verify(src, "forged")).toThrow();
  } finally {
    await cleanup();
  }
  const after = await run(a, (c) => context(c, raw));
  expect(after.options.some((o) => o.supplier === x.ref)).toBe(false);
});
