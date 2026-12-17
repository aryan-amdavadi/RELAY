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

import { simulate } from "../../src/server/simulation/service";
it("persists minimal authorized revisions and rejects stale saves, retries and cancellations", async () => {
  const { ref, a, cleanup } = await reviewed();
  const call = (x: object) => run(a, (c) => simulate(c, { ...ref, ...x }));
  try {
    const { stamp, baseline } = await call({ operation: "open" });
    expect(baseline.status).toBe("UNRESOLVED");
    const edit = {
      stamp,
      operation: "save",
      cases: [{ added: [100, 100] }],
      revision: 0,
      request: crypto.randomUUID(),
    };
    const saved = await call(edit);
    expect(saved.current).toBe(1);
    expect((await call(edit)).history).toEqual([1]);
    await expect(call({ ...edit, request: crypto.randomUUID() })).rejects.toThrow();
    await expect(call({ ...edit, cases: [{}] })).rejects.toThrow();
    await expect(
      run(a, (c) =>
        simulate(c, { ...edit, ...ref, revision: 1, request: crypto.randomUUID() }, () => true),
      ),
    ).rejects.toThrow();
    const restored = await call({ operation: "view", stamp, revision: 1 });
    expect(restored.signature).toBe(saved.signature);
    expect(restored.history).toEqual([1]);
  } finally {
    await cleanup();
  }
  await expect(call({ operation: "refresh" })).rejects.toThrow();
});

it("rejects fabricated comparison keys and keeps different scenarios side by side", async () => {
  const { ref, a, cleanup } = await reviewed();
  try {
    const call = (data: object) => run(a, (c) => simulate(c, { ...ref, ...data }));
    const { stamp } = await call({ operation: "open" });
    const input = {
      operation: "run",
      stamp,
      cases: [
        { name: "A", weight: 4 },
        { name: "B", weight: 2, reject: 1 },
      ],
    };
    const r = await call(input);
    expect(r.summary.totalWeight).toBe(6);
    expect(r.runs[1].status).toBe("CONFLICT");
    await expect(call({ ...input, compare: ["a".repeat(64)] })).rejects.toThrow();
  } finally {
    await cleanup();
  }
});

import { detail } from "../../src/server/scout/inbox";
it("exports only normalized aliases and prepares unsent clarification without revealing stress or budget", async () => {
  const { ref, a, s, x, cleanup } = await reviewed();
  try {
    const { stamp } = await run(a, (c) => simulate(c, { ...ref, operation: "open" }));
    const data = { ...ref, stamp, cases: [{ name: "Private delay" }] };
    const report = await run(a, (c) => simulate(c, { ...data, operation: "export" }));
    expect(JSON.stringify(report.record)).not.toContain(x.ref);
    expect(JSON.stringify(report.record)).not.toMatch(/recipient|contact|@example|inquiry|actor|orgId/i);
    const draft = await run(a, (c) => simulate(c, { ...data, operation: "draft" }));
    const id = draft.threads[0];
    const view = await run(a, (c) => detail(c, { id, side: "buyer" }));
    expect(view.delivered).toBe(false);
    expect(JSON.stringify(view.visible)).not.toMatch(/Private delay|4500000|budget/i);
    await expect(run(s, (c) => detail(c, { id, side: "supplier" }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
