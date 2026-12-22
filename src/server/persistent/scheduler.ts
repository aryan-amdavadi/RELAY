import "server-only";
import {valid} from "./authority";
import {clock,locked,ops,transaction,type DB,enqueue} from "./store";
import {authorized} from "../../domain/persistent/lifecycle";
import {next,slots} from "../../domain/persistent/time";

export type Options={now?:number;ids?:string[]};
export async function schedule(db:DB,o:Options={}){
 const control=await ops(db),at=await clock(db,o.now);
 if(control.stopped)return null;
 await db.query("update watch_ops set scheduler=$1 where id='local'",[at]);
 const {rows:[row]}=await db.query(`select id from watch where state='active' and due<=$1
 and ($2::text[] is null or id=any($2)) order by (org<=$3),org,due,id limit 1 for update`,[at,o.ids??null,control.lasttenant??'']);
 if(!row)return null;
 const w=await locked(db,row.id);
 if(!authorized(w,at)||w.due===null){
   await db.query("update watch set state='expired',due=null,approved=null where id=$1",[w.id]);
   return null;
 }
 // Collapse the pre-grace range into one missed window. At most three hourly slots remain.
 if(!await valid(db,w,at))return null;
 const floor=at-7200000;
 const eligible=slots(w.definition.schedule,Math.max(w.due,floor),4).upcoming.filter(x=>x.at<=at);
 const slot=eligible.at(-1)?.at;
 const job=slot===undefined?null:await enqueue(db,w,slot,at);
 const missed=Number(w.due<floor)+eligible.length-Number(!!job);
 await db.query("update watch_ops set lasttenant=$1,duplicates=duplicates+$2 where id='local'",[w.org,Number(slot!==undefined&&!job)]);
 await db.query("update watch set lastslot=$3,due=$2,skipped=skipped+$4 where id=$1",[w.id,next(w.definition.schedule,at+1),slot??w.due,missed]);
 return job;
}
export const tick=(o:Options={})=>transaction(db=>schedule(db,o));
