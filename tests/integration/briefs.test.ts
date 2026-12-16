import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { write, detail, overview, history, autosave } from "../../src/server/services/requirements";
afterAll(close);
const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
const create = () => ({ type: "create", request: crypto.randomUUID(), private: true, text });
it("creates once, confirms, archives and restores within one tenant", async () => {
  const a = await fixture(),
    b = await fixture(),
    action = create();
  const id = await run(a, (c) => write(c, action));
  expect(await run(a, (c) => write(c, action))).toBe(id);
  await expect(run(b, (c) => detail(c, id))).rejects.toThrow();
  await expect(run(b, (c) => write(c, { id, type: "save", version: 1, text }))).rejects.toThrow();
  expect(await run(b, overview)).toEqual({});
  await run(a, (c) => write(c, { id, type: "save", version: 1, text }));
  await run(a, (c) => write(c, { id, type: "confirm", version: 2 }));
  expect((await run(a, (c) => detail(c, id))).intent?.confirmed).toBe(true);
  await run(a, (c) => write(c, { id, type: "archive", version: 3 }));
  await run(a, (c) => write(c, { id, type: "unarchive", version: 4 }));
  expect(await run(a, overview)).toEqual({ CONFIRMED: 1 });
  const copy = await run(a, (c) => write(c, { id, type: "duplicate", request: crypto.randomUUID() }));
  expect((await run(a, (c) => detail(c, copy))).intent).toBeNull();
  await run(a, (c) => write(c, { id: copy, type: "delete", version: 1 }));
});
it("serializes competing revisions and restores by appending an unconfirmed copy", async () => {
  const owner = await fixture();
  const id = await run(owner, (c) => write(c, create()));
  const save = (version: number, value: string) =>
    run(owner, (c) => write(c, { type: "save", id, version, text: value }));
  await save(1, text);
  await run(owner, (c) => write(c, { id, type: "confirm", version: 2 }));
  const outcomes = await Promise.allSettled([
    save(3, text.replace("150", "200")),
    save(3, text.replace("150", "300")),
  ]);
  expect(outcomes.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(outcomes.find((x) => x.status === "rejected")?.reason.status).toBe(409);
  await run(owner, (c) => write(c, { id, type: "restore", version: 4, from: 2 }));
  const result = await run(owner, (c) => history(c, id, 2, 4));
  expect(result.earlier.confirmed).toBe(true);
  expect(result.later.confirmed).toBe(false);
  expect(result.later.original).toBe(text);
  expect(result.rows.map((r) => r.number)).toEqual([4, 3, 2, 1]);
  expect((await run(owner, (c) => history(c, id, 3, 4))).changes).toContain("quantity");
});
it("keeps mutable drafts separate and rejects stale autosaves", async () => {
  const owner = await fixture(),
    id = await run(owner, (c) => write(c, create()));
  const update = { type: "autosave", id, version: 1, text: "Revised synthetic draft" };
  await run(owner, (c) => autosave(c, update));
  await expect(run(owner, (c) => autosave(c, update))).rejects.toMatchObject({ status: 409 });
  expect(await run(owner, (c) => detail(c, id))).toMatchObject({
    text: update.text,
    record: { revision: 0, version: 2 },
  });
});
it("counts only the active workspace and lists real recent data", async () => {
  const { recent, feed } = await import("../../src/server/services/summary");
  const owner = await fixture(),
    other = await fixture();
  await run(owner, (c) => write(c, create()));
  expect(await run(owner, overview)).toEqual({ DRAFT: 1 });
  expect(await run(other, (c) => recent(c))).toHaveLength(0);
  expect((await run(other, (c) => feed(c))).map((e) => e.kind)).toEqual(["Workspace created"]);
});
it("filters and paginates authorized results with stable order", async () => {
  const { library } = await import("../../src/server/services/library");
  const a = await fixture();
  const f = {
    type: "list",
    page: 1,
    sort: "updated",
    query: "Ahmedabad",
    status: "DRAFT",
    category: "",
  };
  await run(a, async (c) => {
    for (let i = 0; i < 11; i++) await write(c, create());
    const first = await library(c, f),
      second = await library(c, { ...f, page: 2 });
    expect(first.more).toBe(true);
    expect(new Set([...first.items, ...second.items].map((x) => x.id)).size).toBe(11);
    expect((await library(c, { ...f, query: "Missing" })).items).toHaveLength(0);
  });
});
