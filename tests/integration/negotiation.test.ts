import { expect, it, afterAll } from "vitest";
import { run, fixture } from "./helpers";
import { commercial } from "./negotiation-fixture";
import { resolveOffer } from "../../src/server/negotiation/source";
import { close } from "../../src/server/db";
afterAll(close);
it("resolves current whole-order evidence only for the authorized buyer", async () => {
  const { a, s, ref, cleanup, reply } = await commercial();
  try {
    const get = (p = ref, u = a) => run(u, (c) => resolveOffer(c, p));
    expect((await get()).focus.input.unitMinor).toBe(26000);
    for (const u of [s, await fixture()]) await expect(get(ref, u)).rejects.toThrow();
    await expect(get({ ...ref, revision: 2 })).rejects.toThrow();
    await reply(4);
    await expect(get()).rejects.toThrow();
  } finally {
    await cleanup();
  }
});

import { context } from "../../src/server/negotiation/alternatives";
it("rejects unavailable simulation and alternative pins before reading a fallback", async () => {
  const { ref, a, cleanup } = await commercial();
  try {
    expect((await run(a, (c) => context(c, ref))).finder).toBeUndefined();
    for (const pin of [{ simulation: 1 }, { alternative: 1 }])
      await expect(run(a, (c) => context(c, { ...ref, plan: 1, ...pin }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
