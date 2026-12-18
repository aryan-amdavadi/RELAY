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

import { alternatives } from "../../src/server/alternatives/service";
it("recalculates saved searches and only records explicit, scoped approvals", async () => {
  const { a, ref, cleanup } = await reviewed();
  try {
    const call = (p: object) => run(a, (c) => alternatives(c, { source: ref, ...p }));
    const { stamp } = await call({ operation: "open" });
    const config = { categories: ["specification"], extension: 2 };
    const r = await call({ operation: "run", config, stamp });
    const key = r.report!.rows[0].key;
    expect(r.report!.rows[0].status).toBe("APPROVAL");
    const data = {
      stamp,
      config,
      selected: [key],
      request: crypto.randomUUID(),
      revision: 0,
      operation: "save",
    };
    const saved = await call(data);
    expect(saved.latest).toBe(1);
    expect((await call({ ...data, operation: "view", revision: 1 })).report).toEqual(r.report);
    const approval = {
      ...data,
      operation: "approve",
      revision: 1,
      choice: key,
      request: crypto.randomUUID(),
    };
    await expect(call(approval)).rejects.toThrow();
    await expect(
      call({ ...approval, explicit: true, config: { ...config, extension: 1 } }),
    ).rejects.toThrow();
    expect((await call({ ...approval, explicit: true })).approved).toBe(key);
    expect((await call({ operation: "view", stamp, revision: 2 })).approved).toBe(key);
  } finally {
    await cleanup();
  }
});

import { detail } from "../../src/server/scout/inbox";
it("creates recipient-scoped unsent questions and preserves the reviewed plan", async () => {
  const { a, s, ref, cleanup } = await reviewed();
  try {
    const call = (p: object) => run(a, (c) => alternatives(c, { source: ref, ...p }));
    const { stamp } = await call({ operation: "open" });
    const config = { categories: ["specification"], extension: 2 };
    const report = (await call({ operation: "run", config, stamp })).report!;
    const data = {
      operation: "draft",
      request: crypto.randomUUID(),
      revision: 0,
      stamp,
      config,
      choice: report.rows[0].key,
      explicit: true,
    };
    const d = await call(data);
    const id = d.threads[0];
    expect((await call(data)).threads).toEqual([id]);
    const view = await run(a, (c) => detail(c, { id, side: "buyer" }));
    expect(view.delivered).toBe(false);
    expect(JSON.stringify(view.visible)).toMatch(/certification/);
    expect(JSON.stringify(view.visible)).not.toMatch(/budget|4500000|shortlist/i);
    await expect(run(s, (c) => detail(c, { id, side: "supplier" }))).rejects.toThrow();
    expect((await call({ operation: "open" })).stamp).toBe(stamp);
  } finally {
    await cleanup();
  }
});

it("exports reauthorized decision records and refuses unresolved draft handoff", async () => {
  const { ref, a, x, cleanup } = await reviewed();
  try {
    const call = (p: object) => run(a, (c) => alternatives(c, { source: ref, ...p }));
    const { stamp } = await call({ operation: "open" });
    const body = { operation: "export", stamp, config: { extension: 1, categories: ["specification"] } };
    const result = await call(body);
    const record = JSON.stringify(result.record);
    for (const hidden of [a.uid, x.ref, ref.id, "@example", "recipient", "actor", "thread"])
      expect(record.includes(hidden)).toBe(false);
    expect(result.record?.report.engine).toBe("finder-1");
    await expect(
      call({
        ...body,
        operation: "handoff",
        choice: result.report!.rows[0].key,
        explicit: true,
        revision: 0,
        request: crypto.randomUUID(),
      }),
    ).rejects.toThrow();
    expect((await call({ operation: "open" })).latest).toBe(0);
  } finally {
    await cleanup();
  }
});

it("rechecks protected export and approved detail after withdrawal, rejecting forged operations and actor crossover", async () => {
  const { ref, a, s, cleanup } = await reviewed();
  const call = (p: object, who = a) => run(who, (c) => alternatives(c, { source: ref, ...p }));
  const { stamp } = await call({ operation: "open" });
  const data = { stamp, operation: "save", revision: 0, request: crypto.randomUUID() };
  try {
    const res = await Promise.allSettled([call(data), call({ ...data, request: crypto.randomUUID() })]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const op of ["view", "approve", "export", "draft", "handoff"])
      await expect(call({ ...data, operation: op, revision: 1 }, s)).rejects.toThrow();
    for (const field of [
      { results: [] },
      { approved: true },
      { source: { ...ref, head: -1 } },
      { choice: "x" },
      { operation: "dispatch" },
    ])
      await expect(call({ ...data, ...field })).rejects.toThrow();
    await expect(
      run(a, (c) => alternatives(c, { ...data, source: ref, operation: "export" }, () => true)),
    ).rejects.toThrow();
  } finally {
    await cleanup();
  }
  for (const op of ["view", "export", "draft", "handoff"])
    await expect(call({ ...data, operation: op, revision: 1 })).rejects.toThrow();
});
