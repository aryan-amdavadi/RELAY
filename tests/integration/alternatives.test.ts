import { expect, it } from "vitest";
import { afterAll } from "vitest";
import { close } from "../../src/server/db";
import { run, fixture } from "./helpers";
import { reviewed } from "./reviewed";
import { study } from "../../src/server/alternatives/source";
afterAll(close);
it("requires current buyer authority for both plan and simulation references", async () => {
  const { ref, a, s, cleanup } = await reviewed();
  try {
    const x = await run(a, (c) => study(c, ref));
    expect(x.input.graph.quantity).toBe(150);
    for (const id of [s, await fixture()]) await expect(run(id, (c) => study(c, ref))).rejects.toThrow();
    await expect(run(a, (c) => study(c, { ...ref, simulation: 1 }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
  await expect(run(a, (c) => study(c, ref))).rejects.toThrow();
});

import { history, snapshot } from "../../src/server/alternatives/history";
it("rolls back interrupted inserts and serializes identical requests", async () => {
  const { a, ref, cleanup } = await reviewed();
  try {
    const body = snapshot.parse({
      config: {},
      parent: 0,
      results: [],
      selected: [],
      signature: "a".repeat(64),
      action: "cancel",
    });
    const token = crypto.randomUUID();
    const apply = (stop = () => false) =>
      run(a, async (c) => (await history(c, await study(c, ref, true))).append(token, body, stop));
    let n = 0;
    await expect(apply(() => ++n === 2)).rejects.toThrow();
    expect(await Promise.all([apply(), apply()])).toEqual([1, 1]);
    const first = await run(a, async (c) => (await history(c, await study(c, ref))).read(1));
    expect(first.action).toBe("cancel");
  } finally {
    await cleanup();
  }
});
