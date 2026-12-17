import { it, expect, afterAll } from "vitest";
import { close } from "../../src/server/db";
import { run, fixture } from "./helpers";
import { setup } from "./scout-fixtures";
import { plans } from "../../src/server/coalition/plans";
import { resolve } from "../../src/server/simulation/source";
afterAll(close);
async function reviewed() {
  const data = await setup();
  const { a, x } = data,
    ref = { id: x.id, head: 1 };
  const call = (body: object) => run(a, (c) => plans(c, { id: x.id, ...body }));
  const { source } = await call({ operation: "preview" });
  const settings = { confirmed: true, stamp: source!.stamp, filters: { suppliers: [x.ref] } };
  const { result } = await call({ operation: "search", ...settings });
  const p = result!.plans[0];
  const save = {
    ...settings,
    operation: "save",
    choice: p.choice,
    selection: p.assignments.map(({ id, count }) => ({ id, count })),
  };
  await call({ ...save, head: 0 });
  return { ...data, ref, call, save };
}
it("resolves current reviewed work, rejects other buyers, participants and superseded or withdrawn facts", async () => {
  const { ref, a, s, call, save, cleanup } = await reviewed();
  const read = () => run(a, (c) => resolve(c, ref));
  try {
    const src = await read();
    expect(src.search.limits.plans).toBe(128);
    expect((await read()).stamp).toBe(src.stamp);
    for (const who of [s, await fixture()])
      await expect(run(who, (c) => resolve(c, ref))).rejects.toThrow();
    await expect(run(a, (c) => resolve(c, { ...ref, graph: src.graph }))).rejects.toThrow();
    await call({ ...save, head: 1 });
    await expect(read()).rejects.toThrow();
    ref.head++;
    expect((await read()).stamp).not.toBe(src.stamp);
  } finally {
    await cleanup();
  }
  await expect(read()).rejects.toThrow();
});
