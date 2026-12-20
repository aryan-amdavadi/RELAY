import { afterAll, expect, it } from "vitest";
import { inspectRun } from "../../src/domain/discovery/inspection";
import { objective as parseObjective } from "../../src/domain/discovery/contracts";
import { close } from "../../src/server/db";
import { discovery } from "../../src/server/discovery/service";
import { run, fixture } from "./helpers";
import { setup } from "./scout-fixtures";

afterAll(close);

it("executes an authorized saved supplier discovery objective and persists one advisory run", async () => {
  const { a, s, x, cleanup } = await setup();
  const objective = {
    id: crypto.randomUUID(), revision: 1, inquiryId: x.id, categories: ["supplier"], quantity: 150, unit: "boxes",
    permittedSources: ["inquiry", "authorized-suppliers"], permittedCapabilities: ["supplier.search"],
  };
  try {
    const saved = await run(a, (c) => discovery(c, { operation: "save", objective, request: crypto.randomUUID() }));
    expect(saved).toMatchObject({ objectiveId: objective.id, revision: 1, saved: true });
    await run(a, async (c) => {
      await expect(discovery({ ...c, role: "VIEWER" }, { operation: "save", objective, request: crypto.randomUUID() })).rejects.toThrow();
      await expect(discovery({ ...c, role: "VIEWER" }, { operation: "run", objective, runRequest: crypto.randomUUID() })).rejects.toThrow();
    });
    const opened = await run(a, c=>discovery(c,{operation:"open",objective}));
    expect(opened.objectives).toMatchObject([{id:objective.id,revision:1}]);
    expect(opened.tasks?.map(t=>t.capability)).toEqual(["supplier.search"]);
    const runRequest = crypto.randomUUID();
    const changed = { ...objective, budget: { maxTasks: 90 } };
    await expect(run(a, (c) => discovery(c, { operation: "run", objective: changed, runRequest }))).rejects.toMatchObject({status:409});
    const first = await run(a, (c) => discovery(c, { operation: "run", objective, runRequest }));
    expect(first.idempotent).toBe(false);
    expect(first.result).toBeDefined();
    if (!first.result) throw new Error("Discovery run result missing");
    expect(first.result).toMatchObject({ state: "completed", termination: "search-exhausted", completedTasks: 1 });
    expect(first.result.evidence.length).toBeGreaterThan(0);
    expect(first.result.decisions?.[0].outcome).toBe("allowed");
    expect(inspectRun(parseObjective.parse(objective),first.result).hypotheses.length).toBeGreaterThan(0);
    expect(first.result.findings.every((item) => item.kind === "supplier")).toBe(true);
    expect(await run(a, (c) => discovery(c, { operation: "run", objective, runRequest }))).toMatchObject({ idempotent: true, result: first.result });
    const history = await run(a,c=>discovery(c,{operation:"view",objective}));
    expect(history.history).toEqual([first.result]);
    await expect(run(s, (c) => discovery(c, { operation: "view", objective }))).rejects.toThrow();
    await expect(run(await fixture(), (c) => discovery(c, { operation: "view", objective }))).rejects.toThrow();
  } finally {
    await cleanup();
  }
});
