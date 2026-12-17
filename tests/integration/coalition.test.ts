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

import { plans } from "../../src/server/coalition/plans";
it("rebuilds decisions on save, rejects stale and forged commands and preserves audit revisions", async () => {
  const { a, s, x, cleanup } = await setup();
  const request = (data: object) => run(a, (c) => plans(c, { id: x.id, ...data }));
  try {
    const { source } = await request({ operation: "preview" });
    const input = { stamp: source!.stamp, confirmed: true, filters: { suppliers: [x.ref] } };
    const { result } = await request({ ...input, operation: "search" });
    const first = result!.plans[0];
    expect(first.status).toBe("unresolved");
    const save = {
      ...input,
      operation: "save",
      head: 0,
      choice: first.choice,
      selection: first.assignments.map(({ id, count }) => ({ id, count })),
    };
    await expect(request({ ...save, choice: "a".repeat(64) })).rejects.toThrow();
    const race = await Promise.allSettled([request(save), request(save)]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(run(s, (c) => plans(c, { id: x.id, operation: "export", head: 1 }))).rejects.toThrow();
    await request({ ...save, head: 1 });
    expect((await request({ operation: "export", head: 2 })).current?.diff?.revision).toBe(1);
  } finally {
    await cleanup();
  }
  await expect(request({ operation: "read", head: 2 })).rejects.toThrow();
  expect((await request({ operation: "refresh", head: 2 })).changed).toBe(true);
  expect((await request({ operation: "archive", head: 2 })).head).toBe(3);
});

import { approve } from "../../src/server/scout/approval";
import { dispatch } from "../../src/server/scout/dispatch";
import { detail } from "../../src/server/scout/inbox";
import { respond } from "../../src/server/scout/responses";
import { withdraw } from "../../src/server/scout/evaluate";
import { sample } from "../../src/domain/coalition/sample";
it("isolates unsent drafts, reconciles only the exact approved response and revokes on withdrawal", async () => {
  const { a, s, x, cleanup } = await setup();
  const recipe = { coordination: 0 };
  const request = (data: object) => run(a, (c) => plans(c, { id: x.id, ...data }));
  const search = async () => {
    const { source } = await request({ operation: "preview", recipe });
    const input = { recipe, stamp: source!.stamp, confirmed: true, filters: { suppliers: [x.ref] } };
    const { result } = await request({ ...input, operation: "search" });
    return { source: source!, input, p: result!.plans[0] };
  };
  try {
    const { source, input, p } = await search();
    await request({
      ...input,
      operation: "save",
      head: 0,
      choice: p.choice,
      selection: p.assignments.map(({ id, count }) => ({ id, count })),
    });
    const { threads } = await request({ operation: "draft", head: 1 });
    const id = threads![0];
    expect((await request({ operation: "draft", head: 1 })).threads).toEqual(threads);
    const d = await run(a, (c) => detail(c, { id, side: "buyer" }));
    expect(d.visible.coalition?.quantity).toBe(150);
    expect(d.delivered).toBe(false);
    expect(JSON.stringify(d.visible)).not.toMatch(/budget|4500000|supplierId|other participants/i);
    await expect(run(s, (c) => detail(c, { id, side: "supplier" }))).rejects.toThrow();
    const auth = { id, version: d.version, digest: d.review!.digest, explicit: true };
    await expect(run(a, (c) => approve(c, auth, new Date(Date.now() + 86400000)))).rejects.toThrow();
    const grant = await run(a, (c) => approve(c, auth));
    await run(a, (c) => dispatch(c, grant));
    const v = await run(s, (c) => detail(c, { id, side: "supplier" }));
    const o = sample(source.graph.tasks[0], "lab");
    o.quote!.terms!.end = "2099-01-01T00:00:00Z";
    const data = {
      answers: v.visible.questions.map((q) => ({
        id: q.id,
        state: "CONFIRMED_BY_SUPPLIER",
        value: "yes",
      })),
      quote: o.quote,
      declaration: o.terms,
    };
    const reply = { id, version: v.version, request: crypto.randomUUID(), operation: "submit", data };
    await expect(
      run(s, (c) => respond(c, { ...reply, data: { ...data, quote: { ...o.quote, quantity: 75 } } })),
    ).rejects.toThrow();
    await run(s, (c) => respond(c, reply));
    await expect(request({ operation: "read", head: 1 })).rejects.toThrow();
    const next = await search();
    expect(next.p.assignments[0].participation).toBe("declared");
    expect(next.p.status, JSON.stringify(next.p.issues)).toBe("eligible");
    await run(s, (c) => withdraw(c, { id, version: v.version + 1 }));
    expect((await search()).p).toBeUndefined();
  } finally {
    await cleanup();
  }
});
