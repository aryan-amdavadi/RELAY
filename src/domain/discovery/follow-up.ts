import type {Objective, Task, CapabilityId} from "./contracts";
import type {Finding} from "./orchestrator";
import {buildTask,type Hash} from "./tasks";

// Only server-produced codes and typed observations can select a follow-up.
// Titles, descriptions and free text never enter the control path.
export function followUp(goal:Objective, item:Task, rows:Finding[], tasks:Task[], hash:Hash){
  const common={inquiryId:goal.inquiryId,inquiryRevision:item.input.inquiryRevision};
  const allowed=(cap:CapabilityId)=>goal.permittedCapabilities.includes(cap)&&
    !goal.prohibitedCapabilities.includes(cap)&&!tasks.some(t=>t.capability===cap);
  const permits=(s:Objective["permittedSources"][number])=>goal.permittedSources.includes(s);
  const refs=[...new Set(rows.flatMap(r=>r.evidenceRefs).map(hash))].slice(0,32);
  if(!refs.length||!permits("inquiry")||goal.requiredApprovals.length)return;
  const propose=(capability:CapabilityId,input:object,reason:string,dependencies=[item.id])=>
    allowed(capability)?{refs,next:buildTask({objective:goal,capability,dependencies,
      input:{...common,...input},priority:70,reason},hash)}:undefined;
  if(item.capability==="capacity.evaluate"&&goal.categories.includes("capacity")&&
     rows.some(r=>r.kind==="capacity"&&r.status==="SHORTFALL")&&
     permits("coalitions")&&permits("authorized-suppliers")&&permits("published-capabilities")){
    const process=tasks.find(t=>t.capability==="capability.search");
    if(process)return propose("coalition.discover",{limit:Math.min(50,goal.budget.maxCandidates)},
      "Declared capacity falls short. Check hypothetical split allocations.",[item.id,process.id]);
  }
  if(item.capability==="simulation.run"&&goal.categories.includes("risk")&&
      rows.some(r=>r.kind==="simulation"&&r.attributes?.bottleneck===true)&&
      goal.fulfillmentPlanId&&permits("fulfillment-plans")&&permits("alternatives")&&goal.budget.maxAlternativeEvaluations)
    return propose("alternative.evaluate",{sourceId:goal.fulfillmentPlanId,sourceRevision:goal.fulfillmentPlanRevision,caseLimit:1},
      "A simulated shortfall or delay warrants a bounded search for an alternative.");
  if(item.capability==="offer.evaluate"&&goal.categories.includes("feasibility")&&
      rows.some(r=>r.kind==="offer"&&r.attributes?.comparable===true)&&
      goal.negotiationId&&permits("offers")&&permits("negotiations")&&goal.budget.maxNegotiationEvaluations)
    return propose("negotiation.evaluate",{sourceId:goal.negotiationId,sourceRevision:goal.negotiationRevision,caseLimit:1},
      "Comparable delivered offers justify a private commercial review.");
  if(item.capability==="evidence.gaps"&&rows.some(r=>r.kind==="evidence-gap"&&r.attributes?.nextCapability==="clarification.recommend"))
    return propose("clarification.recommend",{references:refs},
      "Prioritize "+rows.filter(r=>r.attributes?.nextCapability==="clarification.recommend").length+
      " unresolved supplier checks by affected matches. Review only, no dispatch.");
}
