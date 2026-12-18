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

import { history } from "../../src/server/negotiation/history";
import { record } from "../../src/domain/negotiation/rounds";
it("rolls back interrupted writes and serializes duplicate cancellations", async () => {
  const { a, ref, cleanup } = await commercial();
  try {
    const session = crypto.randomUUID(),
      req = crypto.randomUUID();
    const body = record.parse({
      schema: 1,
      action: "cancel",
      selected: [],
      parent: 0,
      config: {},
      source: ref,
      signature: "a".repeat(64),
      results: [],
      conceded: 0,
    });
    const save = (stop = () => false, request: string = req) =>
      run(a, async (c) =>
        (await history(c, await context(c, ref), session)).append(request, body, stop),
      );
    let n = 0;
    await expect(save(() => ++n === 2)).rejects.toThrow();
    expect(await Promise.all([save(), save()])).toEqual([1, 1]);
    await expect(save(undefined, crypto.randomUUID())).rejects.toThrow();
  } finally {
    await cleanup();
  }
});

import { negotiation } from "../../src/server/negotiation/service";
it("replays exact private selections, records a buyer report, and rejects fabricated grants", async () => {
  const { ref, a, cleanup } = await commercial();
  try {
    const call = (data: object) => run(a, (c) => negotiation(c, { source: ref, ...data }));
    const { stamp, session } = await call({ operation: "open" }),
      args = { stamp, session, config: { allow: ["unit"], request: { unit: 25000 } } };
    const r = await call({ ...args, operation: "run" }),
      choice = r.report.rows[0].key;
    const save = {
      ...args,
      operation: "save",
      revision: 0,
      request: crypto.randomUUID(),
      selected: [choice],
    };
    expect((await call(save)).latest).toBe(1);
    expect((await call({ ...args, operation: "view", revision: 1 })).selected).toEqual([choice]);
    const next = { ...save, choice, explicit: true, revision: 1, request: crypto.randomUUID() };
    await expect(call({ ...next, operation: "approval" })).rejects.toThrow();
    const result = await call({ ...next, operation: "response", answer: { state: "ambiguous" } });
    expect(result.report.history.last?.reply.guidance).toBe("Clarify");
    expect(result.latest).toBe(2);
  } finally {
    await cleanup();
  }
});

it("requires an exact preview before saving an internal unsent draft", async () => {
  const { ref, a, cleanup } = await commercial();
  try {
    const call = (data: object) => run(a, (c) => negotiation(c, { source: ref, ...data }));
    const { stamp, session } = await call({ operation: "open" }),
      q = { stamp, session, config: { allow: ["unit"], request: { unit: 25000 }, maximum: 4444123 } };
    const r = await call({ ...q, operation: "run" }),
      selected = [r.report.rows[0].key];
    const args = {
      ...q,
      selected,
      revision: 0,
      operation: "draft",
      explicit: true,
      request: crypto.randomUUID(),
    };
    await expect(call(args)).rejects.toThrow();
    const d = await call({ ...args, operation: "preview" });
    expect(d.preview?.text).toMatch(/UNSENT/);
    expect(d.preview?.text).not.toMatch(/4444123/);
    expect((await call({ ...args, proof: d.preview?.proof })).latest).toBe(1);
    expect((await call({ ...q, operation: "view", revision: 1 })).preview?.text).toEqual(
      d.preview?.text,
    );
  } finally {
    await cleanup();
  }
});

it("exports private history and records an idempotent advisory handoff on a complete quotation", async () => {
  const { ref, a, cleanup } = await commercial(true);
  try {
    const call = (data: object) => run(a, (c) => negotiation(c, { source: ref, ...data }));
    const { stamp, session } = await call({ operation: "open" }),
      q = { stamp, session, config: { allow: ["unit"], request: { unit: 25000 } } };
    const r = await call({ ...q, operation: "run" }),
      choice = r.report.rows[0].key;
    expect(r.report.rows[0].status, r.report.rows[0].reasons.join(",")).toBe("FEASIBLE");
    const handoff = {
      ...q,
      selected: [choice],
      choice,
      operation: "handoff",
      explicit: true,
      revision: 0,
      request: crypto.randomUUID(),
    };
    expect((await call(handoff)).handoff?.binding).toBe(false);
    expect((await call(handoff)).latest).toBe(1);
    const data = (await call({ ...q, operation: "export", revision: 1 })).internal;
    expect(data?.history).toHaveLength(1);
    expect(data?.report.baseline.terms.unitPrice).toBe(26000);
    expect(JSON.stringify(data)).not.toMatch(/"actor"|@example.test|"org"|"payload"/);
  } finally {
    await cleanup();
  }
});

it("denies crossover, cancelled writes, stale disclosure proofs and forged handoffs", async () => {
  const { a, s, ref, cleanup } = await commercial(true);
  let removed = false;
  try {
    const call = (data: object, u = a, stop = () => false) =>
      run(u, (c) => negotiation(c, { source: ref, ...data }, stop));
    const { stamp, session } = await call({ operation: "open" });
    expect(
      (
        await call({
          operation: "cancel",
          session: crypto.randomUUID(),
          stamp,
          revision: 0,
          request: crypto.randomUUID(),
        })
      ).latest,
    ).toBe(1);
    const args = {
      session,
      stamp,
      config: { allow: ["unit"], request: { unit: 24500 }, approve: ["unit"] },
    };
    const r = await call({ ...args, operation: "run" }),
      choice = r.report.rows[0].key;
    const q = {
      ...args,
      choice,
      selected: [choice],
      revision: 0,
      request: crypto.randomUUID(),
      explicit: true,
    };
    await expect(call({ ...q, operation: "save" }, a, () => true)).rejects.toThrow();
    await expect(call({ ...q, operation: "handoff" })).rejects.toThrow();
    await expect(call({ ...q, operation: "draft", proof: "0".repeat(64) })).rejects.toThrow();
    await expect(call({ ...q, operation: "run", stamp: "0".repeat(64) })).rejects.toThrow();
    await call({ ...q, operation: "save" });
    const approve = { ...q, operation: "approval", revision: 1, request: crypto.randomUUID() };
    await expect(call({ ...approve, config: { ...q.config, maximum: 1 } })).rejects.toThrow();
    await call(approve);
    const handoff = { ...approve, operation: "handoff", revision: 2, request: crypto.randomUUID() };
    expect((await call(handoff)).handoff?.approved).toBe(true);
    for (const operation of [
      "view",
      "run",
      "approval",
      "response",
      "preview",
      "draft",
      "export",
      "handoff",
      "close",
    ]) {
      for (const user of [s, await fixture()])
        await expect(call({ ...handoff, operation }, user)).rejects.toThrow();
    }
    await expect(call({ ...handoff, operation: "preview" })).rejects.toThrow();
    await cleanup();
    removed = true;
    for (const operation of ["view", "preview", "export", "handoff"])
      await expect(call({ ...handoff, operation })).rejects.toThrow();
  } finally {
    if (!removed) await cleanup();
  }
});

import { plans } from "../../src/server/coalition/plans";
import { alternatives } from "../../src/server/alternatives/service";
it("retains a reviewed plan without requiring a saved search, then rechecks a saved alternative", async () => {
  const { a, x, ref, cleanup } = await commercial(true);
  try {
    const call = (body: object) => run(a, (c) => plans(c, { id: x.id, ...body }));
    const { source } = await call({ operation: "preview" });
    const settings = { confirmed: true, stamp: source!.stamp, filters: { suppliers: [x.ref] } };
    const { result } = await call({ operation: "search", ...settings });
    const p = result!.plans[0];
    await call({
      ...settings,
      operation: "save",
      choice: p.choice,
      selection: p.assignments.map(({ id, count }) => ({ id, count })),
      head: 0,
    });
    const read = (alternative?: number) =>
      run(a, (c) => negotiation(c, { operation: "open", source: { ...ref, plan: 1, alternative } }));
    const first = await read();
    expect(first.report.plan?.scope.simulations).toBeGreaterThan(0);
    expect(first.report.batna.choices.some((o) => o.kind === "Reviewed plan")).toBe(true);
    const alt = (body: object) =>
      run(a, (c) => alternatives(c, { source: { id: x.id, head: 1 }, ...body }));
    const { stamp } = await alt({ operation: "open" });
    const saved = await alt({
      operation: "save",
      stamp,
      revision: 0,
      request: crypto.randomUUID(),
      config: { categories: ["specification"], extension: 2 },
    });
    const next = await read(saved.latest);
    expect(next.report.plan?.after).toEqual(saved.report!.baseline.after);
    expect(next.report.batna.choices.some((o) => o.kind === "Plan" && !o.usable)).toBe(true);
    expect(next.stamp).not.toEqual(first.stamp);
  } finally {
    await cleanup();
  }
});

it("uses only declared numerical capacity and blocks a previous proposal following withdrawal", async () => {
  const { a, ref, cleanup } = await commercial(true);
  try {
    const call = (params: object) => run(a, (c) => negotiation(c, { source: ref, ...params }));
    const { stamp, session } = await call({ operation: "open" });
    const q = {
      stamp,
      session,
      config: { allow: ["unit", "quantity"], request: { unit: 25000, quantity: 181 }, concessions: 1 },
    };
    const { report } = await call({ ...q, operation: "run" });
    expect(report.rows.find((r) => r.change.quantity)?.fail).toContain("Capacity exceeded");
    const choice = report.rows.find((r) => r.status === "FEASIBLE")!.key;
    const data = { ...q, selected: [choice], choice, explicit: true };
    await call({ ...data, operation: "save", revision: 0, request: crypto.randomUUID() });
    const next = await call({
      ...data,
      operation: "response",
      revision: 1,
      request: crypto.randomUUID(),
      answer: { state: "withdrawn" },
    });
    expect(next.report.scope.feasible).toBe(0);
    expect(next.report.advice).toMatch(/^Stop/);
    await expect(
      call({ ...data, operation: "handoff", revision: 2, request: crypto.randomUUID() }),
    ).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
