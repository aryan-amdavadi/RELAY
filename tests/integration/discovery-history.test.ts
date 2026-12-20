import { afterAll, expect, it } from "vitest";
import { close } from "../../src/server/db";
import { resolve } from "../../src/server/discovery/context";
import { history } from "../../src/server/discovery/history";
import { run, fixture } from "./helpers";
import { setup } from "./scout-fixtures";

afterAll(close);

it("persists actor-scoped objective revisions and terminal discovery runs idempotently", async () => {
  const { a, s, x, cleanup } = await setup();
  const objectiveId = crypto.randomUUID();
  const objective = {
    id: objectiveId, revision: 1, inquiryId: x.id, categories: ["supplier"], quantity: 150, unit: "boxes",
    permittedSources: ["inquiry", "authorized-suppliers"], permittedCapabilities: ["supplier.search"],
  };
  try {
    const source = await run(a, (c) => resolve(c, objective));
    const request = crypto.randomUUID();
    const saved = await run(a, async (c) => (await history(c, source)).saveObjective(request, objective));
    expect(saved).toBe(1);
    expect(await run(a, async (c) => (await history(c, await resolve(c, objective))).saveObjective(request, objective))).toBe(1);
    const next=await run(a,async c=>(await history(c,await resolve(c,objective))).saveObjective(crypto.randomUUID(),{...objective,revision:2}));
    expect(next).toBe(2);
    const secondObjective = { ...objective, id: crypto.randomUUID() };
    const secondRequest = crypto.randomUUID();
    const concurrent = await Promise.all([
      run(a, async (c) => (await history(c, await resolve(c, secondObjective))).saveObjective(secondRequest, secondObjective)),
      run(a, async (c) => (await history(c, await resolve(c, secondObjective))).saveObjective(secondRequest, secondObjective)),
    ]);
    expect(concurrent).toEqual([1, 1]);
    const runId = crypto.randomUUID();
    const result = {
      schema: 1, engine: "discovery-1", objectiveId, runId, revision: 1, state: "completed", termination: "search-exhausted",
      tasks: [], completedTasks: 0, findings: [], evidence: [],
      budgetUsed: { steps: 0, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 },
    };
    const runRequest = crypto.randomUUID();
    const savedRun = await run(a, async (c) => (await history(c, await resolve(c, objective))).appendRun(runRequest, objectiveId, 1, source.sourceStamp, result));
    expect(savedRun).toBe(1);
    expect(await run(a, async (c) => (await history(c, await resolve(c, objective))).appendRun(runRequest, objectiveId, 1, source.sourceStamp, result))).toBe(1);
    const viewed = await run(a, async (c) => history(c, await resolve(c, objective)));
    expect(viewed.objectives).toHaveLength(3);
    expect(viewed.runs[0]).toMatchObject({ id: runId, objectiveId, revision: 1, result: { termination: "search-exhausted" } });
    await expect(run(s, async (c) => history(c, source))).rejects.toThrow();
    await expect(run(await fixture(), async (c) => history(c, source))).rejects.toThrow();
    await expect(run(a, async (c) => (await history(c, source)).appendRun(crypto.randomUUID(), objectiveId, 1, "a".repeat(64), { ...result, revision: 2, runId: crypto.randomUUID() }))).rejects.toThrow();
    await expect(run(a, async (c) => (await history(c, source)).appendRun(crypto.randomUUID(), objectiveId, 1, source.sourceStamp, { ...result, revision: 2, runId: crypto.randomUUID(), state: "running" }))).rejects.toThrow();
    let checks = 0;
    await expect(run(a, async (c) => (await history(c, source)).appendRun(crypto.randomUUID(), objectiveId, 1, source.sourceStamp, { ...result, revision: 2, runId: crypto.randomUUID(), state: "cancelled" }, () => ++checks > 1))).rejects.toThrow();
    const competitors = [crypto.randomUUID(), crypto.randomUUID()].map((runId) => {
      const competing = { ...result, revision: 2, runId };
      return run(a, async (c) => (await history(c, await resolve(c, objective))).appendRun(crypto.randomUUID(), objectiveId, 1, source.sourceStamp, competing));
    });
    const outcomes = await Promise.allSettled(competitors);
    expect(outcomes.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
    expect((await run(a, async (c) => history(c, await resolve(c, objective)))).runs).toHaveLength(2);
  } finally {
    await cleanup();
  }
});
