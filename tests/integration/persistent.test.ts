import {it,expect,afterAll} from "vitest";
import {pool,close} from "../../src/server/db";
import {mutate} from "../../src/server/persistent/store";
import {fixture,run} from "./helpers";
import {enrolled,start} from "./persistent-fixture";
afterAll(close);
it("02-08 creates inertly, binds review, denies foreign edits and rejects key reuse",async()=>{
 const {id,call,create,d}=await enrolled(false);
 expect(await call("create",create)).toMatchObject({state:"draft",due:null});
 expect((await pool().query("select * from occurrence where intent=$1",[id])).rowCount).toBe(0);
 await expect(call("activate",{generation:1,request:create.request})).rejects.toMatchObject({status:409});
 await expect(run(await fixture(),c=>mutate(c,{action:"activate",id,generation:1,revision:1,request:crypto.randomUUID()},start))).rejects.toMatchObject({status:404});
 expect(await call("activate",{generation:1})).toMatchObject({due:start,state:"active"});
 expect(await call("edit",{definition:d})).toMatchObject({revision:2,generation:3,due:null,state:"draft"});
 await expect(call("pause")).rejects.toMatchObject({status:409});
});

import {tick,schedule} from "../../src/server/persistent/scheduler";
import {transaction} from "../../src/server/persistent/store";
import {day} from "./persistent-fixture";
const rows=async(id:string)=>(await pool().query("select * from occurrence where intent=$1 order by admitted",[id])).rows;
const watch=async(id:string)=>(await pool().query("select * from watch where id=$1",[id])).rows[0];
it("21-23 rolls back admissions and serializes racing schedulers across restart",async()=>{
 const {id}=await enrolled(),o={ids:[id],now:start};
 await expect(transaction(async db=>{await schedule(db,o);throw Error("cut");})).rejects.toThrow("cut");
 expect(await rows(id)).toHaveLength(0);
 expect(+(await watch(id)).due).toBe(start);
 expect((await Promise.all([tick(o),tick(o)])).filter(Boolean)).toHaveLength(1);
 expect(await tick(o)).toBeNull();
 expect(await rows(id)).toMatchObject([{slot:String(start),state:"queued"}]);
 expect(+(await watch(id)).due).toBe(start+day);
});

import {brief} from "./scout-fixtures";
it("19-20 coalesces hourly slots, bounds downtime and advances past an empty window",async()=>{
 const {id,call,d}=await enrolled();
 await call("edit",{definition:{...d,schedule:{...d.schedule,cadence:{kind:"interval",minutes:60}}}});
 await call("activate",{revision:2,generation:3});
 await tick({ids:[id],now:start+7200000});
 expect(await rows(id)).toMatchObject([{slot:String(start+7200000)}]);
 expect(await watch(id)).toMatchObject({skipped:2,due:String(start+10800000)});
 const b=await enrolled();
 expect(await tick({ids:[b.id],now:start+8.5*day})).toBeNull();
 expect(await watch(b.id)).toMatchObject({skipped:1,due:String(start+9*day)});
});
it("24-28 preserves manual identity and cursor, skips busy and paused windows",async()=>{
 const {id,call}=await enrolled(),key={request:crypto.randomUUID()};
 const first=await call("manual",key);
 expect(await call("manual",key)).toEqual(first);
 expect(+(await watch(id)).due).toBe(start);
 await expect(call("manual")).rejects.toMatchObject({status:409});
 expect(await tick({ids:[id],now:start})).toBeNull();
 expect(await rows(id)).toMatchObject([{kind:"manual"}]);
 await call("pause");
 expect(await tick({ids:[id],now:start+day})).toBeNull();
 expect(await call("resume",{generation:3},start+day)).toMatchObject({due:start+2*day});
});
it("29-30 rotates tenants before returning to the noisy tenant with workers offline",async()=>{
 const source=brief(),many=await Promise.all(Array.from({length:5},()=>enrolled(true,source)));
 const small=await enrolled(),o={ids:[small.id,...many.map(x=>x.id)],now:start};
 await tick(o);await tick(o);
 expect(await rows(small.id)).toMatchObject([{state:"queued",fence:0}]);
 expect((await Promise.all(many.map(x=>rows(x.id)))).flat()).toHaveLength(1);
});

import {claim,heartbeat,duration} from "../../src/server/persistent/lease";
async function running(){
 const f=await enrolled(),o={ids:[f.id],now:start};
 const job=await tick(o);
 const claims=(await Promise.all([claim(o),claim(o)])).filter(x=>x!==null);
 expect(claims).toMatchObject([{job,fence:1}]);
 return {...f,o,key:claims[0]};
}
it("31-33 grants one lease, extends live ownership and refuses late renewals",async()=>{
 const {key,id,o}=await running();
 expect(await heartbeat({...key,owner:crypto.randomUUID()},start)).toBe(false);
 expect(await heartbeat(key,start+5000)).toBe(true);
 expect(await claim({...o,now:start+duration})).toBeNull();
 expect(await heartbeat(key,start+duration+5000)).toBe(false);
 expect(await rows(id)).toMatchObject([{lease:String(start+duration+5000),fence:1}]);
});

import {publish,finish} from "../../src/server/persistent/publish";
import {engine,type Result} from "../../src/domain/discovery/contracts";
function resultFor(objectiveId:string,findings:Result["findings"]=[]):Result{
 return {schema:1,engine,objectiveId,runId:crypto.randomUUID(),revision:1,state:"completed",termination:"search-exhausted",
 tasks:[],completedTasks:0,findings,evidence:[],budgetUsed:{steps:0,candidates:0,graphNodes:0,simulations:0,alternatives:0,negotiations:0}};
}
const results=async(job:string)=>(await pool().query("select * from watch_result where job=$1",[job])).rows;
it("36-37 rolls back the full outcome and makes a committed replay inert",async()=>{
 const {key,goal,id}=await running(),body=resultFor(goal.id);
 await expect(transaction(async db=>{expect(await finish(db,key,body,start)).toBe(true);throw Error("cut");})).rejects.toThrow("cut");
 expect(await results(key.job)).toHaveLength(0);
 expect(await rows(id)).toMatchObject([{state:"running"}]);
 expect(await publish(key,body,start)).toBe(true);
 expect(await publish(key,resultFor(goal.id),start)).toBe(false);
 expect(await results(key.job)).toMatchObject([{run:body.runId}]);
 expect(await rows(id)).toMatchObject([{state:"completed"}]);
});

import {recover,fail} from "../../src/server/persistent/recovery";
it("38-40 and 78 fences the abandoned worker, backs off, quarantines, then requires explicit recovery",async()=>{
 const {key,o,id,goal,call}=await running();
 let now=start+duration;
 expect(await recover({...o,now})).toBe(1);
 for(let fence=2;fence<=3;fence++){
   const ready=+(await rows(id))[0].ready;
   expect(ready-now).toBeGreaterThanOrEqual(1000*(fence-1));
   expect(ready-now).toBeLessThanOrEqual(1000*(fence-1)+500);
   expect(await claim({...o,now:ready-1})).toBeNull();
   now=ready;
   const replacement=await claim({...o,now});
   expect(replacement?.fence).toBe(fence);
   expect(await publish(key,resultFor(goal.id),now)).toBe(false);
   expect(await fail(key,"invalid",now)).toBeNull();
   expect(await fail(replacement!,"transient",now)).toBe(fence===3?"quarantined":"retry");
 }
 expect(await claim({...o,now:now+day})).toBeNull();
 const recovered=await call("retry",{occurrence:key.job},now);
 expect(recovered.job).not.toEqual(key.job);
 expect(await fail((await claim({...o,now}))!,"invalid",now)).toBe("blocked");
 await expect(call("retry",{occurrence:key.job},now)).rejects.toMatchObject({status:409});
 expect(await rows(id)).toMatchObject([{state:"quarantined"},{state:"blocked"}]);
});

import {fork} from "node:child_process";
import {once} from "node:events";
it("77,80 drains a real local loop then restarts without repeating a due slot",async()=>{
 const {id}=await enrolled();
 for(let n=0;n<2;n++){
   const child=fork("scripts/persistent.ts",["loop",id,String(start)],{
     execArgv:["--conditions=react-server","--import","tsx"],silent:true,env:{...process.env,RELAY_AI_ENABLED:"false"}});
   const exit=once(child,"exit");
   try{
     expect(await Promise.race([once(child,"message"),exit])).toEqual(["cycle",undefined]);
     child.kill("SIGTERM");
     expect(await exit).toEqual([0,null]);
   }finally{if(child.exitCode===null&&!child.signalCode)child.kill("SIGKILL");await exit;}
 }
 expect(await rows(id)).toHaveLength(1);
});

it("09-10 denies disabled owners at admission and keeps later privileges outside scope",async()=>{
 const {a,id,d}=await enrolled();
 expect((await pool().query("select definition from watch_revision where intent=$1",[id])).rows[0].definition.goal.permittedCapabilities).toEqual(["supplier.search","evidence.gaps"]);
 expect(d.goal.permittedCapabilities).not.toContain("negotiation.evaluate");
 await pool().query("insert into watch_ops(id,stopped) values($1,true)",["disabled:"+a.uid]);
 expect(await tick({ids:[id],now:start})).toBeNull();
 expect(await watch(id)).toMatchObject({state:"review",approved:null});
});
it("45-46 fails closed on revoked membership at claim, capability and final write",async()=>{
 for(const point of ["claim","heartbeat","publish"]){
   const {a,id,goal}=await enrolled(),o={ids:[id],now:start};
   const job=(await tick(o))!, key=point==="claim"?null:await claim(o);
   await pool().query("update membership set role='VIEWER' where uid=$1",[a.uid]);
   if(!key)expect(await claim(o)).toBeNull();
   else if(point==="heartbeat")expect(await heartbeat(key,start)).toBe(false);
   else expect(await publish(key,resultFor(goal.id),start)).toBe(false);
   expect(await results(job)).toHaveLength(0);
   expect(await watch(id)).toMatchObject({state:"review"});
 }
});

import {commercial} from "./negotiation-fixture";
import {setup} from "./scout-fixtures";
import {discovery} from "../../src/server/discovery/service";
it("55 rejects a replaced approved price instead of following the latest quote",async()=>{
 const t=await commercial(true);
 try{
   const f=await enrolled(true,Promise.resolve({a:t.a,id:t.x.id}),{offerId:t.id,offerRevision:1,categories:["commercial"],
     permittedSources:["inquiry","offers"],permittedCapabilities:["offer.evaluate"]});
   const o={ids:[f.id],now:start};
   expect(await tick(o)).toBeTruthy();
   await t.reply(4);
   expect(await claim(o)).toBeNull();
   expect((await watch(f.id)).state).toBe("review");
 }finally{await t.cleanup();}
});
it("57 refuses a snapshot withdrawn before publication",async()=>{
 const t=await setup();
 let withdrawn=false;
 try{
   const {key,a,goal}=await running();
   const body=(await run(a,c=>discovery(c,{objective:goal,operation:"run",runRequest:crypto.randomUUID()}))).result!;
   expect(body.findings.some(x=>x.id===t.x.ref)).toBe(true);
   await t.cleanup();withdrawn=true;
   await expect(publish(key,body,start)).rejects.toMatchObject({status:409});
   expect(await results(key.job)).toHaveLength(0);
 }finally{if(!withdrawn)await t.cleanup();}
});

it("48 two workers compete for the last tenant permit",async()=>{
 const source=brief(),all=await Promise.all([enrolled(true,source),enrolled(true,source),enrolled(true,source)]);
 const o={now:start,ids:all.map(x=>x.id)};
 for(const f of all)await f.call("manual");
 expect(await claim(o)).toBeTruthy();
 expect((await Promise.all([claim(o),claim(o)])).filter(Boolean)).toHaveLength(1);
 expect((await Promise.all(o.ids.map(rows))).flat().filter(x=>x.reason==="quota")).toHaveLength(1);
});
it("49-50 debits lost work, settles once, delays manual work until rollover",async()=>{
 const {o,key,id,goal,call}=await running();
 await recover({...o,now:start+duration});
 const now=start+duration+2000;
 const replacement=(await claim({...o,now}))!;
 expect(await publish(replacement,resultFor(goal.id),now)).toBe(true);
 expect((await pool().query("select units from watch_attempt where job=$1 order by fence",[key.job])).rows).toEqual([{units:64},{units:1}]);
 for(let i=0;i<4;i++){
   await call("manual",{},now);
   await fail((await claim({...o,now}))!,"invalid",now);
 }
 await call("manual",{},now);
 expect(await claim({...o,now})).toBeNull();
 expect(await claim({...o,now:start+3600000})).toBeTruthy();
});

import {attempt} from "../../src/server/persistent/worker";
it("51 real background execution retains one bounded Phase 13 result outside synchronous history",async()=>{
 const {id,goal}=await enrolled(),o={ids:[id],now:start};
 const job=(await tick(o))!;
 expect(await attempt(o)).toBe(true);
 const [{body}]=await results(job);
 expect(body.objectiveId).toBe(goal.id);
 expect(body.tasks.map((x:{capability:string})=>x.capability)).toContain("supplier.search");
 expect(body.completedTasks).toBeGreaterThan(0);
 expect((await pool().query("select 1 from discovery_run where objective=$1",[goal.id])).rowCount).toBe(0);
 expect(await attempt(o)).toBe(false);
});

import {portfolio} from "./persistent-commercial";
it("52-54 preserves hard scope and charges nested simulation, alternative and pinned negotiation",async()=>{
 const {id,goal,cleanup}=await portfolio();
 try{
   const o={ids:[id],now:start},job=(await tick(o))!;
   expect(await attempt(o)).toBe(true);
   const body:Result=(await results(job))[0].body;
   expect(body.budgetUsed).toMatchObject({simulations:6,alternatives:1,negotiations:1});
   expect(body.tasks.every(x=>x.state==="completed")).toBe(true);
   expect(body.findings.filter(f=>f.kind==="offer")).toMatchObject([{status:"FEASIBLE"}]);
   expect(body.findings.filter(f=>f.kind==="ranking")[0].title).toMatch(/Single eligible quote.*weighted 30 to 30/);
   expect(JSON.stringify(body)).not.toMatch(/4444123|25271/);
   const {rows:[saved]}=await pool().query("select definition from watch_revision where intent=$1",[id]);
   expect(saved.definition.goal).toEqual(goal);
   expect(saved.definition.goal.quantity).toBe(150);
 }finally{await cleanup();}
});

import {emergency} from "../../src/server/persistent/store";
it("41-44 serializes lifecycle decisions on both sides of the publication barrier",async()=>{
 for(const action of ["pause","edit","archive","cancel"]){
   const {key,goal,call,d,o}=await running();
   await call(action,action==="edit"?{definition:d}:action==="cancel"?{occurrence:key.job}:{});
   expect(await publish(key,resultFor(goal.id),start)).toBe(false);
   expect(await results(key.job)).toHaveLength(0);
   if(action!=="cancel")expect(await tick({...o,now:start+day})).toBeNull();
 }
 const {key,goal,call,id}=await running();
 let late:Promise<unknown>|undefined;
 await transaction(async db=>{
   expect(await finish(db,key,resultFor(goal.id),start)).toBe(true);
   late=call("cancel",{occurrence:key.job});
 });
 await expect(late).rejects.toMatchObject({status:409});
 expect(await rows(id)).toMatchObject([{state:"completed"}]);
});
it("47 stops new work and permanently fences old owners even after enable",async()=>{
 const {key,goal}=await running(),other=await enrolled(),o={ids:[other.id],now:start};
 await tick(o);
 try{
   await emergency(true);
   expect(await claim(o)).toBeNull();
   expect(await heartbeat(key,start)).toBe(false);
 }finally{await emergency(false);}
 expect(await publish(key,resultFor(goal.id),start)).toBe(false);
 expect(await claim(o)).toBeTruthy();
});

it("61-69 preserves the complete baseline, emits distinct recurrences and scopes acknowledgment",async()=>{
 const {goal,id,call}=await enrolled();
 const statuses=["CONFLICT","COMPATIBLE","COMPATIBLE","CONFLICT","CONFLICT","COMPATIBLE"];
 const jobs:string[]=[];
 for(const [i,status] of statuses.entries()){
   const o={ids:[id],now:start+i*day};
   jobs.push((await tick(o))!);
   const key=(await claim(o))!;
   const body={...resultFor(goal.id,[{id:"synthetic",kind:"supplier",status}]),truncated:i===3};
   expect(await publish(key,body,o.now)).toBe(true);
   expect(await publish(key,body,o.now)).toBe(false);
 }
 const history=await Promise.all(jobs.map(async job=>(await results(job))[0]));
 expect(history.map(x=>x.notice)).toEqual([false,true,false,false,true,true]);
 expect(history[4].baseline).toBe(jobs[2]);
 expect(history[4].changes.items[0].kind).toBe("Confirmed loss of eligibility");
 const occurrence=jobs[5];
 await expect(run(await fixture(),c=>mutate(c,{id,occurrence,action:"ack",request:crypto.randomUUID(),revision:1,generation:2},start+6*day))).rejects.toMatchObject({status:404});
 expect((await results(occurrence))[0].ack).toBeNull();
 await call("ack",{occurrence},start+6*day);
 expect(+(await results(occurrence))[0].ack).toBe(start+6*day);
});

import {read,cleanup,list} from "../../src/server/persistent/history";
it("71,72,76 restricts history, masks withdrawn evidence and clears only old terminal bodies",async()=>{
 const t=await setup();
 let withdrawn=false;
 try{
   const {id,a,call}=await enrolled(),o={ids:[id],now:start},other=await fixture();
   const job=(await tick(o))!;
   expect(await attempt(o)).toBe(true);
   const view=()=>run(a,c=>read(c,id,0,start));
   expect(JSON.stringify(await view())).toContain(t.x.ref);
   expect(await run(other,c=>list(c))).toEqual([]);
   await expect(run(other,c=>read(c,id))).rejects.toMatchObject({status:404});
   expect((await run(a,c=>read(c,id,5,start))).entries).toEqual([]);
   await t.cleanup();withdrawn=true;
   expect(JSON.stringify(await view())).not.toContain(t.x.ref);
   await call("manual");
   const live=(await claim(o))!;
   expect(await cleanup(start+31*day,id)).toBe(1);
   expect(await results(job)).toMatchObject([{body:null,notice:false}]);
   expect(await heartbeat(live,start+100)).toBe(true);
   expect(await tick(o)).toBeNull();
 }finally{if(!withdrawn)await t.cleanup();}
});
