import assert from "node:assert/strict";
import {cpus,totalmem} from "node:os";
import {isolated,projection} from "./matching-fixtures";
import {write} from "../src/server/services/requirements";
import {discovery} from "../src/server/discovery/service";
import {resolve} from "../src/server/discovery/context";
import {fingerprint as hash} from "../src/server/intelligence/dna";
import {retrieve} from "../src/server/matching/pool";
import {objective,capabilities,sources,type Category} from "../src/domain/discovery/contracts";
import {normalizeObjective} from "../src/domain/discovery/normalize";
import {evaluatePolicy} from "../src/domain/discovery/policy";
import {decompose} from "../src/domain/discovery/decompose";
import {planTasks} from "../src/domain/discovery/planner";
import {adaptDiscoveryPlan} from "../src/domain/discovery/replan";
import {buildCapabilityGraph} from "../src/domain/discovery/capability-graph";
import {buildEvidenceGraph} from "../src/domain/discovery/evidence";
import {rankOpportunities} from "../src/domain/discovery/rank";
import {discoverSimulation} from "../src/domain/discovery/simulation";
import {discoverAlternatives} from "../src/domain/discovery/alternatives";
import {discoverNegotiation} from "../src/domain/discovery/negotiation";
import {gift} from "../src/domain/simulation/gift";
import {fixture} from "../src/domain/alternatives/fixture";
import {example} from "../src/domain/pricing/example";

async function time<T>(name:string,fn:()=>T|Promise<T>){
  const times:number[]=[];let peak=0;
  for(let i=-2;i<20;i++){
    const heap=process.memoryUsage().heapUsed,start=performance.now();
    const output=await fn();
    assert(output!==undefined);
    if(i>=0)times.push(performance.now()-start);
    peak=Math.max(peak,process.memoryUsage().heapUsed-heap);
  }
  times.sort((a,b)=>a-b);
  console.info(JSON.stringify({name,median:+((times[9]+times[10])/2).toFixed(4),p95:+times[18].toFixed(4),peakHeapDelta:peak}));
}

process.exitCode=1;
isolated(async c=>{
  const {db,uid,org}=c;
  console.info(JSON.stringify({node:process.version,os:process.platform,cpu:cpus()[0].model,ram:totalmem(),cores:cpus().length,
    postgres:(await db.query("show server_version")).rows[0].server_version,warmups:2,samples:20}));
  await db.query('insert into "user"(id,name,email) values($1,$2,$3)',[uid,c.name,uid+"@example.test"]);
  await db.query("insert into organization(id,name) values($1,$2)",[org,c.name]);
  await db.query("insert into membership(org,uid,role) values($1,$2,'OWNER')",[org,uid]);
  const text="150 boxes in Ahmedabad under ₹45000 within 12 days";
  const id=await write(c,{type:"create",text,private:true,request:crypto.randomUUID()});
  await write(c,{type:"save",id,version:1,text});await write(c,{type:"confirm",id,version:2});
  const goal=(category:Category)=>objective.parse({id:crypto.randomUUID(),revision:1,inquiryId:id,quantity:150,unit:"boxes",
    categories:[category],permittedSources:sources,permittedCapabilities:capabilities,budget:{maxCandidates:500,maxGraphNodes:256}});
  const g=goal("supplier"),source=(await resolve(c,g)).source;
  const normalized=normalizeObjective(g,source);
  assert(normalized.ok);
  await time("normalize",()=>normalizeObjective(g,source));
  const plan=decompose(normalized.value,hash);
  await time("plan",()=>planTasks(decompose(normalized.value,hash).tasks));
  await time("policy",()=>evaluatePolicy({authorized:true,tenantScoped:true,capability:"supplier.search",source:"authorized-suppliers",permittedCapabilities:capabilities,prohibitedCapabilities:[],permittedSources:sources,requiredApproval:false,approvalGranted:false,evidenceSufficient:true,budgetAvailable:true,cancelled:false,sourceCurrent:true,commercialWithinScope:true,dataAllowed:true}));
  const ref=hash("fixture");
  await time("replan",()=>adaptDiscoveryPlan({objectiveId:g.id,permittedCapabilities:capabilities,maxTasks:8,revision:0,maxRevisions:2,currentTasks:[plan.tasks[0]],proposedTasks:[{task:plan.tasks[1],justificationEvidenceRefs:[ref]}],observedEvidenceRefs:[ref],previouslyObservedEvidenceRefs:[]}));
  await time("persist objective",()=>discovery(c,{operation:"save",objective:goal("supplier"),request:crypto.randomUUID()}));
  for(const n of [2,100]){
    const claims=Array.from({length:n},(_,i)=>({supplierRef:hash(i),supplierName:"Synthetic "+i,publicationRevision:1,claimName:"Print",process:"Print",products:["box"],materials:["board"],upstream:[],support:"SUPPORTED",conditions:"",execution:"IN_HOUSE",observed:"2026-01-01T00:00:00Z",expiry:"2027-01-01T00:00:00Z"}));
    const graph=()=>buildCapabilityGraph(claims,hash,{maxNodes:256,maxEdges:512,asOf:"2026-07-01T00:00:00Z"});
    await time("graph "+graph().nodes.length+" nodes",graph);
  }
  const evidence=Array.from({length:20},(_,i)=>({source:"authorized-suppliers",sourceRef:"synthetic",sourceRevision:i+1,field:"capacity",claimDigest:hash(i),support:i%2?"DISPUTED":"SELF_DECLARED",observedAt:"2026-01-01T00:00:00Z",validUntil:"2027-01-01T00:00:00Z"}));
  await time("contradictory evidence",()=>buildEvidenceGraph(evidence,"2026-07-01T00:00:00Z",hash));
  const candidates=Array.from({length:100},(_,i)=>({id:hash(i),status:"infeasible",mandatoryEvidenceComplete:false,costPaise:1,deliveryDays:1,evidenceScore:0,riskScore:100}));
  await time("rank 100 rejected",()=>rankOpportunities({candidates,reference:{maxCostPaise:500,maxDeliveryDays:10},weights:g.ranking}));
  const pin={id,revision:1},pins={expectedSource:pin,resolvedSource:pin},budget={maxEvaluations:1,usedEvaluations:0};
  await time("simulation",()=>discoverSimulation({...pins,model:gift(),scenarios:[{}],budget:{maxSimulations:1,usedSimulations:0}}));
  await time("alternative",()=>discoverAlternatives({...pins,study:fixture(),settings:{budget:1},budget},hash));
  await time("negotiation",()=>discoverNegotiation({...pins,study:{input:example(),others:[],entries:[],stamp:"fixture"},policy:{allow:["unit"],request:{unit:27000}},budget},hash));
  let start=1;
  for(const n of [10,100,1000,10000]){
    await db.query(`with added as (
      insert into supplier(id,org,name,category,areas,managed,lifecycle,"optIn",private,published)
      select i::text,i::text,'Synthetic '||i,'Synthetic','{}',true,'PUBLISHED',true,false,1 from generate_series($1::int,$2::int) i returning id,name)
      insert into passport(id,org,profile,version,snapshot,"publicView")
      select id,id,id,1,'{}',jsonb_set($3::jsonb,'{name}',to_jsonb(name)) from added`,
      [start,n,projection("Synthetic","boxes","Print","200")]);
    start=n+1;
    await db.query("analyze supplier");await db.query("analyze passport");
    await time("retrieve "+n,async()=>{
      const found=await retrieve(c,"boxes",20);assert.equal(found.ids.length,Math.min(20,n));return found;
    });
    if(n!==100)continue;
    for(const category of ["supplier","capability","capacity","coalition","evidence-gap","comprehensive","limited","cancel"] as const){
      const x=goal(category==="limited"||category==="cancel"?"supplier":category);
      if(category==="limited")x.budget.maxSteps=1;
      await discovery(c,{operation:"save",objective:x,request:crypto.randomUUID()});
      const run=async()=>{
        await db.query("savepoint isolated_run");
        try{
          const result=await discovery(c,{operation:"run",objective:x,runRequest:crypto.randomUUID()},()=>category==="cancel");
          assert(category!=="cancel"&&result.result);
          assert(!result.result.tasks.some(t=>t.state==="failed"),category);
          if(category==="limited")assert.equal(result.result.termination,"budget-exhausted");
          return result.result;
        }catch(e){
          if(category==="cancel"&&e instanceof Error&&"status" in e&&e.status===409)return "cancelled";
          throw e;
        }finally{
          await db.query("rollback to savepoint isolated_run");
          await db.query("release savepoint isolated_run");
        }
      };
      await time("service "+category,run);
      const outcome=await run();
      if(typeof outcome==="string"){console.info(JSON.stringify({category,outcome}));continue;}
      console.info(JSON.stringify({category,initial:outcome.tasks.filter(t=>!outcome.revisions?.some(r=>r.addedTaskIds.includes(t.id))).map(t=>t.capability),
        executed:outcome.tasks.filter(t=>t.attempts).map(t=>t.capability),revisions:outcome.revisions?.map(r=>r.reason),
        facts:[...new Set(outcome.findings.map(r=>String(r.kind)+" · "+String(r.status)))],
        candidates:outcome.findings.filter(r=>r.kind==="supplier").length,
        resources:outcome.budgetUsed,findings:outcome.findings.length,evidence:outcome.evidence.length,
        termination:outcome.termination,truncated:outcome.truncated}));
    }
  }
}).then(()=>{process.exitCode=0;}).catch(error=>{
  console.error("Discovery benchmark stopped",error?.name,error?.status, String(error?.stack).split("\n").filter(line=>line.includes("discovery-benchmark.ts:")).slice(0,2));
});
