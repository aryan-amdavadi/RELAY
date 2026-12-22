import "server-only";
import {randomInt} from "node:crypto";
import {guard,type Claim} from "./lease";
import {clock,ops,transaction,type DB} from "./store";
import type {Options} from "./scheduler";

type Reason="transient"|"invalid"|"denied"|"source"|"expired-lease";
async function settle(db:DB,job:string,fence:number,reason:Reason,at:number){
 const retry=reason==="transient"||reason==="expired-lease";
 const state=retry?(fence>=3?"quarantined":"retry"):"blocked";
 const ready=at+(state==="retry"?1000*2**(fence-1)+randomInt(501):0);
 await db.query("update watch_attempt set finished=$3,reason=$4 where job=$1 and fence=$2 and finished is null",[job,fence,at,reason]);
 await db.query("update occurrence set state=$2,ready=$3,lease=null,reason=$4,finished=$5 where id=$1",[job,state,ready,reason,state==="retry"?null:at]);
 return state;
}
export const fail=(key:Claim,reason:Exclude<Reason,"expired-lease">,now?:number)=>transaction(async db=>{
 const live=await guard(db,key,now);
 if(!live)return null;
 return settle(db,key.job,key.fence,reason,live.at);
});
export const recover=(o:Options={})=>transaction(async db=>{
 await ops(db);
 const at=await clock(db,o.now);
 const {rows}=await db.query(`select id,fence from occurrence where state='running' and lease<=$1
   and ($2::text[] is null or intent=any($2)) order by lease limit 20 for update skip locked`,[at,o.ids??null]);
 for(const row of rows)await settle(db,row.id,row.fence,"expired-lease",at);
 return rows.length;
});
