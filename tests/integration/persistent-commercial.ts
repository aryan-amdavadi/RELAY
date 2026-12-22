import {commercial} from "./negotiation-fixture";
import {run} from "./helpers";
import {plans} from "../../src/server/coalition/plans";
import {negotiation} from "../../src/server/negotiation/service";
import {objective,capabilities,sources} from "../../src/domain/discovery/contracts";
import {enrolled} from "./persistent-fixture";
export async function portfolio(identity?:Parameters<typeof commercial>[1]){
  const {a,ref,x,cleanup}=await commercial(true,identity);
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

    const f=await enrolled(true,Promise.resolve({a,id:x.id}),g);
    return {...f,cleanup};
  }catch(error){await cleanup();throw error;}
}
