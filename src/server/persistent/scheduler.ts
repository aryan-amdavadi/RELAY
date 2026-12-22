import "server-only";
import {clock,locked,ops,transaction,type DB,type Watch} from "./store";
import {authorized} from "../../domain/persistent/lifecycle";
import {next} from "../../domain/persistent/time";

export async function enqueue(db:DB,w:Watch,slot:number,at:number,key?:string){
 const id=crypto.randomUUID();
 const added=await db.query(`insert into occurrence(id,intent,revision,generation,kind,slot,identity,ready,admitted)
 values($1,$2,$3,$4,$5,$6,$7,$8,$8) on conflict do nothing`,
 [id,w.id,w.revision,w.generation,key?"manual":"scheduled",slot,key??String(slot),at]);
 return added.rowCount?id:null;
}
export type Options={now?:number;ids?:string[]};
export async function schedule(db:DB,o:Options={}){
 const control=await ops(db),at=await clock(db,o.now);
 if(control.stopped)return null;
 await db.query("update watch_ops set scheduler=$1 where id='local'",[at]);
 const {rows:[row]}=await db.query(`select id from watch where state='active' and due<=$1
 and ($2::text[] is null or id=any($2)) order by due,id limit 1 for update`,[at,o.ids??null]);
 if(!row)return null;
 const w=await locked(db,row.id);
 if(!authorized(w,at)||w.due===null){
   await db.query("update watch set state='expired',due=null,approved=null where id=$1",[w.id]);
   return null;
 }
 const job=await enqueue(db,w,w.due,at);
 await db.query("update watch set lastslot=due,due=$2 where id=$1",[w.id,next(w.definition.schedule,at+1)]);
 return job;
}
export const tick=(o:Options={})=>transaction(db=>schedule(db,o));
