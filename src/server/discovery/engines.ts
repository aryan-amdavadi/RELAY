import "server-only";
import {z} from "zod";
import type {Objective} from "../../domain/discovery/contracts";
import {discoverSimulation} from "../../domain/discovery/simulation";
import {discoverAlternatives} from "../../domain/discovery/alternatives";
import {discoverNegotiation} from "../../domain/discovery/negotiation";
import {project} from "../../domain/simulation/projection";
import {scenario,canonical} from "../../domain/simulation/model";
import {assess} from "../../domain/pricing/assess";
import {resolve as resolvePlan} from "../simulation/source";
import {project as offers} from "../pricing/project";
import {context} from "../negotiation/alternatives";
import {history} from "../negotiation/history";
import {snapshot} from "../alternatives/history";
import {fingerprint} from "../intelligence/dna";
import {ensure,type Context} from "../services/access";

export async function resolvePins(c:Context,g:Objective){
  const permits=(s:Objective["permittedSources"][number])=>g.permittedSources.includes(s);
  const id=g.inquiryId,head=g.fulfillmentPlanRevision;
  ensure(!head||(id===g.fulfillmentPlanId&&permits("fulfillment-plans")),403);
  ensure(!g.simulationId||(head&&id===g.simulationId&&permits("simulations")),403);
  ensure(!g.alternativeId||(head&&id===g.alternativeId&&permits("alternatives")),403);
  ensure(!g.offerId||permits("offers"),403);
  ensure(!g.negotiationId||(g.offerId&&permits("negotiations")),403);
  ensure(!head||g.permittedCapabilities.some(k=>k==="simulation.run"||k==="alternative.evaluate"),403);
  ensure(!g.offerId||g.permittedCapabilities.some(k=>k==="offer.evaluate"||k==="negotiation.evaluate"),403);
  ensure(!g.negotiationId||g.permittedCapabilities.includes("negotiation.evaluate"),403);
  ensure(!g.alternativeId||g.permittedCapabilities.includes("alternative.evaluate"),403);
  const plan=head?await resolvePlan(c,{id,head}):null;
  const model=plan?project(plan):null;
  let cases=[scenario.parse({})];
  let config;
  if(plan&&model){
    const args=[c.org,id,plan.revision,head];
    if(g.simulationRevision){
      const {rows:[saved]}=await c.db.query("select revision,stamp,digest,body from simulation_run where org=$1 and brief=$2 and number=$3 and plan=$4 order by revision desc limit 1",args);
      ensure(saved&&saved.revision===g.simulationRevision&&saved.stamp===plan.stamp&&saved.digest===fingerprint(saved.body),409);
      cases=z.array(scenario).min(1).max(8).parse(saved.body.cases);
    }
    if(g.alternativeRevision){
      const {rows:[saved]}=await c.db.query("select revision,stamp,digest,body from alternative_run where org=$1 and brief=$2 and number=$3 and plan=$4 and actor=$5 order by revision desc limit 1",[...args,c.uid]);
      const signature=fingerprint([plan.stamp,cases.map(s=>canonical(model,s))]);
      const expected=fingerprint([{id,head,simulation:g.simulationRevision},plan.stamp,signature]);
      ensure(saved&&saved.revision===g.alternativeRevision&&saved.stamp===expected&&saved.digest===fingerprint(saved.body),409);
      const body=snapshot.parse(saved.body);
      ensure(body.action==="save"&&body.simulation===g.simulationRevision,409);
      config=body.config;
    }
  }
  const offer=g.offerId?(await offers(c,{brief:id,ids:[g.offerId]})).entries.find(e=>e.source.inquiry===g.offerId):undefined;
  ensure(!g.offerId||(offer&&offer.source.number===g.offerRevision),409);
  const commercial=offer&&g.negotiationId?await context(c,{brief:id,inquiry:g.offerId,revision:offer.source.revision,number:g.offerRevision}):null;
  const prior=commercial&&g.negotiationId?await history(c,commercial,g.negotiationId):null;
  if(prior)ensure(prior.latest===g.negotiationRevision&&prior.entries.at(-1)?.action==="save",409);
  const stamp=fingerprint([plan?.stamp,cases,config,offer?.source,offer?assess(offer.input):null,commercial?.stamp,prior?.latest]);
  return {plan,model,cases,config,offer,commercial,prior,stamp};
}

export function intelligence(g:Objective,p:Awaited<ReturnType<typeof resolvePins>>,stop:()=>boolean){
  const {plan,model,cases,config,offer,commercial,prior}=p;
  const pin={id:g.inquiryId,revision:g.fulfillmentPlanRevision};
  const record=(kind:string,title:string,status:string,attributes:object)=>({
    id:fingerprint([kind,p.stamp,title]),kind,title,status,evidenceRefs:[p.stamp],attributes
  });
  return {
    "offer.evaluate":async()=>{
      ensure(offer,409);
      const decision=assess(offer.input);
      return {records:[record("offer","Delivered offer · "+decision.state,decision.eligible?"FEASIBLE":"REVIEW",{issues:decision.reasons,costPaise:decision.eligible?decision.upper:null,eligible:decision.eligible,
        comparable:decision.eligible&&!!commercial?.pool.entries.some(e=>e.source.inquiry!==g.offerId&&assess(e.input).eligible)})],truncated:false};
    },
    "simulation.run":async()=>{
      ensure(plan&&model,409);
      const r=discoverSimulation({expectedSource:pin,resolvedSource:{id:plan.ref.id,revision:plan.ref.head},model,scenarios:cases,
        budget:{maxSimulations:cases.length,usedSimulations:0}},stop);
      ensure(r.status==="completed",409);
      return {records:r.results.map(x=>record("simulation","Hypothetical fulfillment · case "+(x.scenario+1),x.result.status,{plan:plan.ref.head,bottleneck:"short" in x.result&&(x.result.short>0||x.result.time==="FAIL")})),truncated:false};
    },
    "alternative.evaluate":async()=>{
      ensure(plan,409);
      const {graph,parts,day,zone,asOf,src}=plan;
      const r=discoverAlternatives({expectedSource:pin,resolvedSource:{id:plan.ref.id,revision:plan.ref.head},
        study:{graph,parts,day,zone,asOf,scope:src.scope,options:src.options,cases:g.simulationRevision?cases:[],truncated:src.truncated,stamp:p.stamp},
        settings:{...config,depth:Math.min(config?.depth??3,g.budget.maxSearchDepth),budget:1,limit:1},
        budget:{maxEvaluations:1,usedEvaluations:0}},fingerprint,stop);
      ensure(r.report&&r.status==="completed",409);
      return {records:r.report.rows.map(x=>record("alternative",x.target.join(" · "),x.status,{reasons:x.why})),truncated:r.report.scope.termination==="EXHAUSTED"};
    },
    "negotiation.evaluate":async()=>{
      ensure(commercial&&prior,409);
      const {focus,pool,stamp}=commercial;
      const saved=prior.entries.at(-1)!;
      const ref={id:g.negotiationId,revision:prior.latest};
      const r=discoverNegotiation({expectedSource:ref,resolvedSource:ref,
        study:{input:focus.input,others:pool.entries.filter(e=>e!==focus).map(e=>e.input),stamp,entries:prior.entries.slice(0,-1)},
        policy:{...saved.config,simulations:Math.min(1,saved.config.simulations)},budget:{maxEvaluations:1,usedEvaluations:0}},fingerprint,stop);
      ensure(["completed","budget-exhausted"].includes(r.status),409);
      return {records:[record("negotiation","Private negotiation review",r.status,{counts:r.results})],truncated:r.status!=="completed"};
    }
  };
}
