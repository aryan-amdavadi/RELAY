import "server-only";
import type {PoolClient} from "pg";
import {pool} from "../db";
import {ensure,type Context} from "../services/access";
import {requireWriter} from "../services/authorization";
import {fingerprint} from "../intelligence/dna";
import {resolve} from "../discovery/context";
import {history} from "../discovery/history";
import {command,definition,type Definition,type State} from "../../domain/persistent/contracts";
import {transition} from "../../domain/persistent/lifecycle";
import {next} from "../../domain/persistent/time";

export type DB=PoolClient;
export type Watch={id:string;org:string;actor:string;state:State;revision:number;generation:number;approved:number|null;
  expiry:number;due:number|null;lastslot:number|null;skipped:number;reason:string|null;definition:Definition;stamp:string};
export async function transaction<T>(fn:(db:DB)=>Promise<T>){
  const db=await pool().connect();
  try{
    await db.query("begin");
    await db.query("set local lock_timeout='3s'");
    const value=await fn(db);
    await db.query("commit");
    return value;
  }catch(e){await db.query("rollback");throw e;}finally{db.release();}
}
export async function clock(db:DB,testNow?:number):Promise<number>{
  if(testNow!==undefined){ensure(process.env.RELAY_TARGET==="test"&&Number.isSafeInteger(testNow),422);return testNow;}
  return Number((await db.query("select floor(extract(epoch from clock_timestamp())*1000) ms")).rows[0].ms);
}
export async function ops(db:DB){
  await db.query("insert into watch_ops(id) values('local') on conflict do nothing");
  return (await db.query("select * from watch_ops where id='local' for update")).rows[0] as {
    stopped:boolean;epoch:number;worker:string|null;scheduler:string|null;lasttenant:string|null;lastclaim:string|null};
}
export async function locked(db:DB,id:string,owner?:Context):Promise<Watch>{
  const {rows:[r]}=await db.query(`select w.*,v.definition,v.stamp from watch w join watch_revision v
    on v.intent=w.id and v.revision=w.revision where w.id=$1 and ($2::text is null or (w.org=$2 and w.actor=$3)) for update of w`,
    [id,owner?.org??null,owner?.uid??null]);
  ensure(r,404);
  return {...r,expiry:+r.expiry,due:r.due===null?null:+r.due,lastslot:r.lastslot===null?null:+r.lastslot,definition:definition.parse(r.definition)};
}
export async function approvedSource(c:Context,d:Definition){
  requireWriter(c);
  ensure(!(await c.db.query("select 1 from watch_ops where id=$1 and stopped for share",["disabled:"+c.uid])).rowCount);
  const ctx=await resolve(c,d.goal);
  const store=await history(c,ctx);
  const latest=store.objectives.filter(x=>x.objective.id===d.goal.id).sort((a,b)=>b.revision-a.revision)[0];
  ensure(latest?.current&&fingerprint(latest.objective)===fingerprint(d.goal),409);
  return ctx.sourceStamp;
}
export async function invalidate(db:DB,id:string,at:number,reason:string){
  await db.query(`with stopped as (update occurrence set state='cancelled',finished=$2,reason=$3,lease=null
    where intent=$1 and state in ('running','retry','queued') returning id)
    update watch_attempt set finished=$2,reason=$3 where job in (select id from stopped) and finished is null`,[id,at,reason]);
}
export type Receipt={id:string;revision:number;generation:number;state:State;due:number|null;job?:string};
export async function mutate(c:Context,raw:unknown,testNow?:number):Promise<Receipt>{
  requireWriter(c);
  const q=command.parse(raw),{db,org,uid}=c,at=await clock(db,testNow);
  const keys=[org,uid,q.request],digest=fingerprint(q);
  const {rows:[prior]}=await db.query("select response,digest from watch_request where org=$1 and actor=$2 and request=$3",keys);
  if(prior){ensure(prior.digest===digest,409);return prior.response;}
  const write=async(r:Receipt)=>{
    await db.query("insert into watch_request(org,actor,request,digest,response) values($1,$2,$3,$4,$5)",[...keys,digest,r]);
    return r;
  };
  const id=q.id;
  const existing=q.action==="create"?null:await locked(db,id,c);
  ensure(!existing||(existing.revision===q.revision&&existing.generation===q.generation),409);
  const d=q.definition??existing?.definition;
  ensure(d,422);
  const expiry=Date.parse(d.schedule.expiry);
  if(existing&&q.action==="ack"){
    ensure(await approvedSource(c,d)===existing.stamp,409);
    const ack=await db.query(`update watch_result r set ack=coalesce(ack,$3) from occurrence j
     where r.job=j.id and j.intent=$1 and r.job=$2 and r.notice and j.revision=$4 and r.body is not null`,[id,q.occurrence,at,q.revision]);
    ensure(ack.rowCount,404);
    return write({id,revision:q.revision,generation:q.generation,state:existing.state,due:existing.due,job:q.occurrence});
  }
  const changed=existing?transition(existing,q.action,at):{state:"draft" as const,approved:null,revision:1,generation:1};
  ensure(changed,409);
  const {revision,generation,state,approved}=changed;
  if(existing&&q.action==="cancel"){
    const {rows:[job]}=await db.query("select state from occurrence where intent=$1 and id=$2 and generation=$3 for update",[id,q.occurrence,generation]);
    ensure(job,404);
    ensure(["running","retry","queued"].includes(job.state),409);
    await invalidate(db,id,at,"buyer");
    return write({id,revision,generation,state,due:existing.due,job:q.occurrence});
  }
  if(existing&&(q.action==="manual"||q.action==="retry")){
    ensure(!(await db.query("select 1 from watch_ops where id='local' and stopped")).rowCount,409);
    if(q.action==="retry"){
      const recovered=await db.query("update occurrence set reason='recovered' where id=$1 and intent=$2 and generation=$3 and state='quarantined' and reason<>'recovered'",[q.occurrence,id,generation]);
      ensure(recovered.rowCount,409);
    }
    ensure(await approvedSource(c,d)===existing.stamp,409);
    const job=await enqueue(db,existing,at,at,q.request);
    ensure(job,409);
    return write({id,revision,generation,state,due:existing.due,job});
  }
  ensure(generation!==existing?.generation,422);
  const active=state==="active";
  const due=active?next(d.schedule,Math.max(at+(q.action==="resume"?1:0),(existing?.lastslot??0)+1)):null;
  if(active)ensure(due!==null&&await approvedSource(c,d)===existing?.stamp,409);
  if(q.definition){
    ensure(next(d.schedule,at)!==null,422);
    const stamp=await approvedSource(c,d);
    if(!existing){
      const added=await db.query("insert into watch(id,org,actor,revision,generation,expiry) values($1,$2,$3,1,1,$4) on conflict do nothing",[id,org,uid,expiry]);
      ensure(added.rowCount,409);
    }
    await db.query("insert into watch_revision(intent,revision,definition,stamp) values($1,$2,$3,$4)",[id,revision,d,stamp]);
  }
  await invalidate(db,id,at,q.action);
  await db.query("update watch set revision=$2,generation=$3,approved=$4,state=$5,due=$6,expiry=$7,reason=null where id=$1",[id,revision,generation,approved,state,due,expiry]);
  return write({id,revision,generation,state,due});
}
export async function enqueue(db:DB,w:Watch,slot:number,at:number,key?:string){
 const id=crypto.randomUUID();
 const added=await db.query(`insert into occurrence(id,intent,revision,generation,kind,slot,identity,ready,admitted)
 values($1,$2,$3,$4,$5,$6,$7,$8,$8) on conflict do nothing`,
 [id,w.id,w.revision,w.generation,key?"manual":"scheduled",slot,key??String(slot),at]);
 return added.rowCount?id:null;
}

export const emergency=(stop:boolean)=>transaction(async db=>{
 await ops(db);
 await db.query("update watch_ops set stopped=$1,epoch=epoch+1 where id='local' and stopped<>$1",[stop]);
});
