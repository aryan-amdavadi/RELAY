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
