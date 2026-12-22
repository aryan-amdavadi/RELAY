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
    expect(first.result).toMatchObject({ state: "completed", termination: "insufficient-evidence", completedTasks: 1 });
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

import { reviewed } from "./reviewed";
it("runs a pinned plan through simulation and bounded alternative evaluation",async()=>{
  const {a,ref,cleanup}=await reviewed();
  try{
    const objective={id:crypto.randomUUID(),revision:1,inquiryId:ref.id,quantity:150,unit:"boxes",categories:["comprehensive"],
      fulfillmentPlanId:ref.id,fulfillmentPlanRevision:ref.head,permittedSources:["inquiry","fulfillment-plans","alternatives","simulations"],
      permittedCapabilities:["simulation.run","alternative.evaluate"],budget:{maxSimulations:5,maxAlternativeEvaluations:1}};
    await run(a,c=>discovery(c,{operation:"save",objective,request:crypto.randomUUID()}));
    const r=await run(a,c=>discovery(c,{operation:"run",objective,runRequest:crypto.randomUUID()}));
    expect(r.result?.tasks.map(t=>t.state)).toEqual(["completed","completed"]);
    expect(r.result?.findings.some(f=>f.kind==="simulation")).toBe(true);
    expect(r.result?.budgetUsed.simulations).toBe(5);
    await expect(run(a,c=>discovery(c,{operation:"view",objective:{...objective,fulfillmentPlanRevision:2}}))).rejects.toThrow();
  }finally{await cleanup();}
});

it("exports only current findings and creates an unsent recipient-scoped Scout draft",async()=>{
  const {a,x,s,cleanup}=await setup();
  const objective={id:crypto.randomUUID(),revision:1,inquiryId:x.id,quantity:150,unit:"boxes",categories:["supplier"],
    permittedSources:["inquiry","authorized-suppliers"],permittedCapabilities:["supplier.search","evidence.gaps","clarification.recommend"],budget:{maxCandidates:200}};
  const call=(operation:string,data:object={})=>run(a,c=>discovery(c,{operation,objective,...data}));
  let runId;
  try{
    await call("save",{request:crypto.randomUUID()});
    const r=(await call("run",{runRequest:crypto.randomUUID()})).result!;
    runId=r.runId;
    expect(r.revisions).toHaveLength(1);
    expect((await call("export",{runId})).action?.report?.findings.length).toBeGreaterThan(0);
    await expect(run(s,c=>discovery(c,{operation:"export",objective,runId:r.runId}))).rejects.toThrow();
    const draft=await call("draft",{runId,selected:x.ref,kind:"supplier"});
    expect(draft.action?.draft?.status).toBe("UNSENT");
    expect(JSON.stringify(draft.action)).not.toContain("45000");
    expect(await run(a,async c=>(await c.db.query("select state,sent from inquiry where org=$1 and brief=$2",[c.org,x.id])).rows)).toEqual([{state:"DRAFT",sent:0}]);
  }finally{await cleanup();}
  await expect(call("export",{runId})).rejects.toThrow();
});

it("retrieves supplier evidence for standalone gap discovery and withholds commercial rankings",async()=>{
  const {a,x,cleanup}=await setup();
  const objective={id:crypto.randomUUID(),revision:1,inquiryId:x.id,quantity:150,unit:"boxes",categories:["evidence-gap"],
    permittedSources:["inquiry","authorized-suppliers"],permittedCapabilities:["supplier.search","evidence.gaps","finding.rank"],budget:{maxCandidates:300}};
  try{
    await run(a,c=>discovery(c,{operation:"save",objective,request:crypto.randomUUID()}));
    const {result}=await run(a,c=>discovery(c,{operation:"run",objective,runRequest:crypto.randomUUID()}));
    expect(result?.findings).toContainEqual(expect.objectContaining({kind:"ranking",status:"WITHHELD"}));
    expect(result?.findings.some(f=>f.kind==="evidence-gap")).toBe(true);
    expect(result?.termination).toBe("objective-satisfied");
    await expect(run(a,c=>discovery(c,{operation:"open",objective:{...objective,certifications:["Unsupported"]}}))).rejects.toMatchObject({status:422});
  }finally{await cleanup();}
});

it("serializes duplicate authorized executions and rolls back cancellation",async()=>{
  const {a,x,cleanup}=await setup();
  const objective={id:crypto.randomUUID(),revision:1,inquiryId:x.id,quantity:150,unit:"boxes",categories:["supplier"],
    permittedSources:["inquiry","authorized-suppliers"],permittedCapabilities:["supplier.search"]};
  try{
    await run(a,c=>discovery(c,{operation:"save",objective,request:crypto.randomUUID()}));
    const runRequest=crypto.randomUUID();
    const start=()=>run(a,c=>discovery(c,{operation:"run",objective,runRequest}));
    const pair=await Promise.all([start(),start()]);
    expect(pair.map(r=>r.idempotent).sort()).toEqual([false,true]);
    expect(pair[0].result).toEqual(pair[1].result);
    let ticks=0;
    await expect(run(a,c=>discovery(c,{operation:"run",objective,runRequest:crypto.randomUUID()},()=>++ticks>5))).rejects.toMatchObject({status:409});
    expect((await run(a,c=>discovery(c,{operation:"view",objective}))).history).toHaveLength(1);
  }finally{await cleanup();}
});
