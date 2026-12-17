import { it, expect, afterAll } from "vitest";
import { close } from "../../src/server/db";
import { run, fixture } from "./helpers";

import { resolve } from "../../src/server/simulation/source";
afterAll(close);
import { reviewed } from "./reviewed";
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

import { team } from "../../src/server/services/teams";
import { workspace } from "../../src/server/services/access";
it("suppresses the entire run after membership loss, including between evaluation and export", async () => {
  const owner = await fixture(),
    a = await fixture();
  const org = await run(owner, (c) => team(c, { type: "createOrg", name: "Simulation isolation" }));
  const invite = await run(owner, (c) => team(c, { type: "invite", email: a.email, role: "MEMBER" }));
  await run(a, (c) => team(c, { type: "accept", id: invite }));
  const { ref, cleanup } = await reviewed(a);
  try {
    const query = { ...ref, operation: "open" };
    const r = await workspace(a, org!, (c) => simulate(c, query));
    await expect(
      workspace(a, org!, async (c) => {
        // Inject a role change in this transaction at the final source read.
        // An independent transaction is serialized by the membership share lock.
        let resolves = 0;
        const db = c.db;
        c.db = new Proxy(db, {
          get(t, k) {
            if (k !== "query") return Reflect.get(t, k);
            return async (...args: unknown[]) => {
              if (
                String(args[0]).includes("from coalition_plan") &&
                String(args[0]).includes("for share") &&
                ++resolves === 2
              )
                await db.query("update membership set role='VIEWER' where uid=$1 and org=$2", [
                  c.uid,
                  c.org,
                ]);
              return Reflect.apply(t.query, t, args);
            };
          },
        });
        return simulate(c, { ...ref, operation: "export", stamp: r.stamp, cases: [{}] });
      }),
    ).rejects.toThrow();
    await run(owner, (c) => team(c, { type: "remove", id: a.uid }));
    await expect(workspace(a, org!, (c) => simulate(c, query))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
it("serializes racing requests, rolls back late cancellation and suppresses stale comparisons and exports", async () => {
  const { a, x, ref, cleanup } = await reviewed();
  const call = (p: object) => run(a, (c) => simulate(c, { ...ref, ...p }));
  const { stamp } = await call({ operation: "open" });
  const save = { operation: "save", stamp, cases: [{}], revision: 0, request: crypto.randomUUID() };
  try {
    let checks = 0;
    const race = await Promise.allSettled([
      run(a, (c) => simulate(c, { ...ref, ...save }, () => ++checks >= 7)),
      call({ ...save, request: crypto.randomUUID() }),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const r = await call({ operation: "open" });
    expect(r.history).toEqual([1]);
    expect(JSON.stringify(r)).not.toContain(x.ref);
    const { rows } = await run(a, (c) =>
      c.db.query("select body from simulation_run where org=$1 and brief=$2", [c.org, ref.id]),
    );
    expect(rows[0].body).not.toHaveProperty("trace");
    await expect(call({ ...save, result: { status: "WITHIN_MODEL" } })).rejects.toThrow();
  } finally {
    await cleanup();
  }
  for (const op of ["run", "export", "view", "draft"])
    await expect(call({ ...save, operation: op, revision: 1 })).rejects.toThrow();
});

import { setup } from "./scout-fixtures";
it("rechecks three existing choices and suppresses comparison after a publication is withdrawn", async () => {
  const first = await setup(),
    second = await setup(),
    third = await reviewed();
  const { a, call, ref } = third;
  const open = (body: object) => run(a, (c) => simulate(c, { ...ref, ...body }));
  let removed = false;
  try {
    for (const supplier of [first, second]) {
      const { source } = await call({ operation: "preview" });
      const settings = {
        confirmed: true,
        stamp: source!.stamp,
        filters: { suppliers: [supplier.x.ref] },
      };
      const { result } = await call({ operation: "search", ...settings });
      const p = result!.plans[0];
      await call({
        ...settings,
        operation: "save",
        head: ref.head,
        choice: p.choice,
        selection: p.assignments.map(({ id, count }) => ({ id, count })),
      });
      ref.head++;
    }
    const { stamp, comparison } = await open({ operation: "open" });
    expect(comparison.choices).toHaveLength(2);
    const replay = {
      operation: "export",
      stamp,
      compare: comparison.choices.map((x) => x.key),
      cases: [
        { changes: [{ task: "lot1", delay: 24 }] },
        { changes: [{ task: "lot1", target: "resource", outage: [1, 2] }] },
      ],
    };
    const r = await open(replay);
    expect(r.record?.comparison).toHaveLength(2);
    for (const alt of r.comparison.columns) {
      expect(alt.runs[0]?.status).toBe("UNRESOLVED");
      expect(alt.runs[1]).toBeNull();
    }
    await first.cleanup();
    removed = true;
    await expect(open(replay)).rejects.toThrow();
  } finally {
    if (!removed) await first.cleanup();
    await second.cleanup();
    await third.cleanup();
  }
});
