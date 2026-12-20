import {it,expect,afterAll,vi} from "vitest";
import {close} from "../../src/server/db";
import {discovery} from "../../src/server/discovery/service";
import {negotiation} from "../../src/server/negotiation/service";
import {run} from "./helpers";
import {brief} from "./scout-fixtures";
import {commercial} from "./negotiation-fixture";
afterAll(close);

it("denies unapproved work, task injection, stale authorization and forged retries",async()=>{
  const {a,id}=await brief();
  const objective={id:crypto.randomUUID(),revision:1,inquiryId:id,quantity:150,unit:"boxes",categories:["supplier"],
    permittedSources:["inquiry","authorized-suppliers"],permittedCapabilities:["supplier.search"],requiredApprovals:["manager-review"]};
  const call=(data:object)=>run(a,c=>discovery(c,{objective,...data}));
  const guard=vi.spyOn(globalThis,"fetch").mockRejectedValue(Error("Unexpected network"));
  try{
    await call({operation:"save",request:crypto.randomUUID()});
    const runRequest=crypto.randomUUID();
    for(const key of ["url","sql","task","actor","approvalGranted","executors","sourceStamp"])
      await expect(call({operation:"run",runRequest,[key]:"untrusted"})).rejects.toThrow();
    const report=(await call({operation:"run",runRequest})).result!;
    expect(report.termination).toBe("policy-blocked");
    expect(report.budgetUsed.steps).toBe(0);
    expect(report.findings).toEqual([]);
    await expect(call({operation:"run",runRequest,objective:{...objective,requiredApprovals:[]}})).rejects.toMatchObject({status:409});
    await expect(call({operation:"handoff",runId:report.runId,kind:"supplier",selected:"invented"})).rejects.toThrow();
    await call({operation:"save",objective:{...objective,revision:2},request:crypto.randomUUID()});
    await expect(call({operation:"run",runRequest})).rejects.toMatchObject({status:409});
    expect(guard).not.toHaveBeenCalled();
  }finally{guard.mockRestore();}
});

it("binds offer and negotiation to buyer, hides terms and invalidates a changed response",async()=>{
  const {a,s,ref,cleanup,reply}=await commercial();
  try{
    const call=(q:object)=>run(a,c=>negotiation(c,{source:ref,...q}));
    const {session,stamp}=await call({operation:"open"});
    const config={allow:["unit"],request:{unit:25271},maximum:4444123};
    const result=await call({operation:"run",session,stamp,config});
    await call({operation:"save",session,stamp,config,revision:0,request:crypto.randomUUID(),selected:[result.report.rows[0].key]});
    const objective={id:crypto.randomUUID(),revision:1,inquiryId:ref.brief,offerId:ref.inquiry,offerRevision:ref.number,
      negotiationId:session,negotiationRevision:1,quantity:150,unit:"boxes",categories:["commercial"],
      permittedSources:["inquiry","offers","negotiations"],permittedCapabilities:["offer.evaluate","negotiation.evaluate"],
      budget:{maxSimulations:1,maxNegotiationEvaluations:1}};
    const inspect=(operation:string,actor=a)=>run(actor,c=>discovery(c,{operation,objective,request:crypto.randomUUID(),runRequest:crypto.randomUUID()}));
    await expect(inspect("open",s)).rejects.toThrow();
    await inspect("save");
    const r=(await inspect("run")).result!;
    expect(r.completedTasks).toBe(2);
    expect(r.findings.map(f=>f.kind).sort()).toEqual(["negotiation","offer"]);
    expect(JSON.stringify(r)).not.toMatch(/25271|4444123|BATNA|floor/);
    await reply(4);
    await expect(inspect("view")).rejects.toThrow();
  }finally{await cleanup();}
});
