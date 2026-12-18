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
