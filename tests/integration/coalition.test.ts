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

import { alternatives } from "../../src/server/alternatives/service";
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
    const check = { ...input, operation: "compare", choices: [first.choice] };
    expect((await request(check)).result?.plans[0].choice).toBe(first.choice);
    await expect(request({ ...check, choices: ["f".repeat(64)] })).rejects.toThrow();
    await expect(request({ ...check, stamp: "b".repeat(64) })).rejects.toThrow();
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
      declaration: {
        ...o.terms,
        alternates: [
          {
            schema: 1,
            kind: "schedule",
            from: source.graph.tasks[0].id,
            to: "Later slot",
            process: o.process,
            validThrough: "2099-01-01",
            attributes: { quality: true },
            approval: false,
            duration: 5,
            extra: 100,
          },
        ],
      },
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
    // Reuse the existing approved synthetic response. No additional delivery.
    await request({
      ...next.input,
      operation: "save",
      head: 1,
      choice: next.p.choice,
      selection: next.p.assignments.map(({ id, count }) => ({ id, count })),
    });
    const finder = (p: object) =>
      run(a, (c) => alternatives(c, { ...p, source: { id: x.id, head: 2 } }));
    const { stamp } = await finder({ operation: "open" });
    const config = { categories: ["schedule"] };
    const report = (await finder({ operation: "run", stamp, config })).report!;
    expect(report.rows[0].status).toBe("FEASIBLE");
    expect(report.rows[0].difference.hours).toBe(24);
    const draft = {
      operation: "handoff",
      explicit: true,
      choice: report.rows[0].key,
      config,
      stamp,
      revision: 0,
      request: crypto.randomUUID(),
    };
    const receipt = await finder(draft);
    expect(receipt.handoff?.state).toBe("Advisory draft only");
    expect((await finder(draft)).latest).toBe(1);
    expect((await finder({ operation: "view", stamp, revision: 1 })).handoff).toEqual(receipt.handoff);
    expect((await request({ operation: "read", head: 2 })).head).toBe(2);
    // Start the buyer request while withdrawal is uncommitted. Let
    // the supplier release workspace locks before awaiting the buyer.
    let concurrent: Promise<unknown> | undefined;
    await run(s, async (c) => {
      await withdraw(c, { id, version: v.version + 1 });
      concurrent = expect(request({ ...next.input, operation: "search" })).rejects.toThrow();
    });
    await concurrent;
    expect((await search()).p).toBeUndefined();
  } finally {
    await cleanup();
  }
});
import { team } from "../../src/server/services/teams";
import { workspace } from "../../src/server/services/access";
import { command } from "../../src/server/coalition/plans";
import { declaration } from "../../src/domain/coalition/model";
import { search as optimize } from "../../src/domain/coalition/search";
import { sampleGraph, instant } from "../../src/domain/coalition/sample";
it("revokes planner access immediately on team removal", async () => {
  const owner = await fixture(),
    member = await fixture();
  const org = await run(owner, (c) => team(c, { type: "createOrg", name: "Synthetic shared planning" }));
  const invitation = await run(owner, (c) =>
    team(c, { type: "invite", email: member.email, role: "MEMBER" }),
  );
  await run(member, (c) => team(c, { type: "accept", id: invitation }));
  const { x, cleanup } = await setup(true, member);
  const load = () => workspace(member, org!, (c) => plans(c, { operation: "preview", id: x.id }));
  try {
    expect((await load()).source?.brief).toBe(x.id);
    await run(owner, (c) => team(c, { type: "remove", id: member.uid }));
    await expect(load()).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
it("bounds work before enumerating and rejects control text in declarations", () => {
  const request = {
    operation: "search",
    id: crypto.randomUUID(),
    stamp: "a".repeat(64),
    confirmed: true,
  };
  expect(
    command.safeParse({ ...request, filters: { suppliers: Array(51).fill(request.stamp) } }).success,
  ).toBe(false);
  expect(declaration.safeParse({ resource: "<script>" }).success).toBe(false);
  const g = sampleGraph(false);
  expect(() => optimize(g, Array(1001).fill(sample(g.tasks[0], "x")), "lab", instant)).toThrow(/limit/i);
});
