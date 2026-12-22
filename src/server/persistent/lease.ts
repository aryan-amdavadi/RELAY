import "server-only";
import {reserve} from "./quota";
import {valid} from "./authority";
import {authorized} from "../../domain/persistent/lifecycle";
import {clock,transaction,locked,ops,invalidate,type Watch,type DB} from "./store";
import type {Options} from "./scheduler";

export const duration=60000;
export type Claim={job:string;intent:string;owner:string;fence:number;epoch:number};
export const claim=(o:Options={})=>transaction(async db=>{
 const control=await ops(db),at=await clock(db,o.now);
 if(control.stopped)return null;
 const {rows:[j]}=await db.query(`select j.id,j.intent,j.generation,j.revision,j.fence from occurrence j join watch w on w.id=j.intent
   where j.state in ('queued','retry') and j.ready<=$1 and ($2::text[] is null or j.intent=any($2))
   order by (w.org<=$3),w.org,j.ready,j.id limit 1 for update of w`,[at,o.ids??null,control.lastclaim??""]);
 if(!j)return null;
 const w=await locked(db,j.intent);
 if(!authorized(w,at)||w.generation!==j.generation||w.revision!==j.revision){
   await invalidate(db,w.id,at,"inactive");return null;
 }
 if(!await valid(db,w,at))return null;
 const cost=await reserve(db,w,j.id,at);
 if(cost===null)return null;
 const owner=crypto.randomUUID(),fence=j.fence+1,epoch=control.epoch;
 const changed=await db.query(`update occurrence set state='running',reason=null,owner=$2,fence=$3,lease=$4
   where id=$1 and state in ('queued','retry')`,[j.id,owner,fence,at+duration]);
 if(!changed.rowCount)return null;
 await db.query("insert into watch_attempt(job,owner,fence,started,beat,epoch,units,reserved) values($1,$2,$3,$4,$4,$5,$6,$6)",[j.id,owner,fence,at,epoch,cost]);
 await db.query("update watch_ops set lastclaim=$1 where id='local'",[w.org]);
 return {job:j.id as string,intent:w.id,owner,fence,epoch};
});

export async function guard(db:DB,key:Claim,now?:number):Promise<{at:number;w:Watch}|null>{
 const control=await ops(db);
 const w=await locked(db,key.intent);
 const at=await clock(db,now);
 const live=await db.query(`select 1 from occurrence where id=$1 and intent=$2 and owner=$3 and fence=$4
   and generation=$5 and revision=$6 and state='running' and lease>$7 for update`,
   [key.job,w.id,key.owner,key.fence,w.generation,w.revision,at]);
 if(!live.rowCount||control.epoch!==key.epoch||control.stopped||!authorized(w,at)){
   await db.query("update watch_ops set stale=stale+1 where id='local'");return null;
 }
 if(!await valid(db,w,at))return null;
 return {at,w};
}
export const heartbeat=(key:Claim,now?:number)=>transaction(async db=>{
 const live=await guard(db,key,now);
 if(!live)return false;
 await db.query("update occurrence set lease=$2 where id=$1",[key.job,live.at+duration]);
 await db.query("update watch_attempt set beat=$3 where job=$1 and fence=$2",[key.job,key.fence,live.at]);
 return true;
});
