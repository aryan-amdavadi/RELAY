import "server-only";
import {pool} from "../db";
import {Denied,ensure} from "../services/access";
import {discovery} from "../discovery/service";
import {claim,guard,heartbeat,type Claim} from "./lease";
import {fail} from "./recovery";
import {principal} from "./authority";
import {transaction} from "./store";
import {publish} from "./publish";
import type {Options} from "./scheduler";

export async function calculate(key:Claim,now?:number){
 const input=await transaction(async db=>{
   const live=await guard(db,key,now);
   ensure(live,409);
   const c=await principal(db,live.w);
   ensure(c);
   return {c,goal:live.w.definition.goal};
 });
 // Autocommit reads. Nothing is held across executor invocations.
 const db=await pool().connect();
 try{
   const run=await discovery({...input.c,db},{operation:"run",objective:input.goal,runRequest:key.job},()=>false,{
     beforeCapability:async()=>ensure(await heartbeat(key,now),409)
   });
   ensure(run.result&&!run.idempotent,409);
   return run.result;
 }finally{db.release();}
}
export async function attempt(o:Options={}){
 const key=await claim(o);
 if(!key)return false;
 try{
   const body=await calculate(key,o.now);
   return await publish(key,body,o.now);
 }catch(error){
   const transient=error instanceof Error&&"code" in error&&["40001","40P01","55P03","ECONNRESET"].includes(String(error.code));
   await fail(key,transient?"transient":error instanceof Denied?"source":"invalid",o.now);
   return false;
 }
}
