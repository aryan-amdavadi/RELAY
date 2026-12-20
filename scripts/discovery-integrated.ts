import assert from "node:assert/strict";
import {commercial} from "../tests/integration/negotiation-fixture";
import {run} from "../tests/integration/helpers";
import {close,pool} from "../src/server/db";
import {discovery} from "../src/server/discovery/service";
import {plans} from "../src/server/coalition/plans";
import {negotiation} from "../src/server/negotiation/service";
import {objective,capabilities,sources} from "../src/domain/discovery/contracts";
import {inspectRun} from "../src/domain/discovery/inspection";

async function measure(){
  assert.equal(process.env.RELAY_TARGET,"test");
  assert.equal(process.env.RELAY_AI_ENABLED,"false");
  assert.equal((await pool().query("select current_database() n")).rows[0].n,"relay_test");
  const {a,ref,x,cleanup}=await commercial(true);
  try{
    const plan=(body:object)=>run(a,c=>plans(c,{id:x.id,...body}));
    const {source}=await plan({operation:"preview"});
    const settings={confirmed:true,stamp:source!.stamp,filters:{suppliers:[x.ref]}};
    const p=(await plan({...settings,operation:"search"})).result!.plans[0];
    await plan({...settings,operation:"save",head:0,choice:p.choice,selection:p.assignments.map(({id,count})=>({id,count}))});
    const call=(q:object)=>run(a,c=>negotiation(c,{source:ref,...q}));
    const {session,stamp}=await call({operation:"open"});
    const config={allow:["unit"],request:{unit:25271},maximum:4444123};
    const preview=await call({operation:"run",session,stamp,config});
    await call({operation:"save",session,stamp,config,revision:0,request:crypto.randomUUID(),selected:[preview.report.rows[0].key]});
    const g=objective.parse({id:crypto.randomUUID(),revision:1,inquiryId:x.id,quantity:150,unit:"boxes",
      offerId:ref.inquiry,offerRevision:ref.number,negotiationId:session,negotiationRevision:1,
      fulfillmentPlanId:x.id,fulfillmentPlanRevision:1,categories:["comprehensive"],
      permittedCapabilities:capabilities,permittedSources:sources,
      budget:{maxCandidates:500,maxGraphNodes:256,maxSimulations:12,maxAlternativeEvaluations:1,maxNegotiationEvaluations:1}});
    const action=(operation:string,extra:object={})=>run(a,c=>discovery(c,{operation,objective:g,...extra}));
    const initial=(await action("open")).tasks!;
    await action("save",{request:crypto.randomUUID()});
    const times:number[]=[];
    for(let i=-2;i<20;i++){
      const start=performance.now();
      const result=(await action("run",{runRequest:crypto.randomUUID()})).result!;
      if(i>=0)times.push(performance.now()-start);
      assert(result.tasks.every(t=>t.state==="completed"));
      assert.equal(result.budgetUsed.negotiations,1);
      assert.equal(result.budgetUsed.alternatives,1);
      assert.equal(result.budgetUsed.simulations,6);
      if(i===0){
        const {coverage,hypotheses,rows}=inspectRun(g,result);
        const offer=rows.find(f=>f.kind==="offer"&&f.status==="FEASIBLE");
        const handoff=offer?(await action("handoff",{selected:offer.id,kind:offer.kind,runId:result.runId})).action?.handoff?.status:null;
        console.info(JSON.stringify({category:"integrated comprehensive",initial:initial.map(t=>t.capability),
          executed:result.tasks.map(t=>t.capability),resources:result.budgetUsed,revisions:result.revisions?.map(r=>r.reason),
          facts:[...new Set(rows.map(r=>r.kind+" · "+r.status))],candidates:rows.filter(r=>r.kind==="supplier").length,
          hypotheses:hypotheses.map(h=>h.status),coverage,termination:result.termination,handoff}));
      }
    }
    times.sort((a,b)=>a-b);
    console.info(JSON.stringify({name:"integrated service with growing history",samples:20,warmups:2,
      median:+((times[9]+times[10])/2).toFixed(3),p95:+times[18].toFixed(3)}));
  }finally{await cleanup();}
}
process.exitCode=1;
measure().finally(close).then(()=>{process.exitCode=0;}).catch(e=>console.error("Integrated discovery benchmark failed",e?.name,e?.status,
  String(e?.stack).split("\n").filter(line=>line.includes("discovery-integrated.ts:")).slice(0,2)));
