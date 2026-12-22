import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {z} from "zod";
import {pool,close} from "../src/server/db";
import {tick} from "../src/server/persistent/scheduler";
import {attempt} from "../src/server/persistent/worker";
import {recover} from "../src/server/persistent/recovery";
import {transaction,ops} from "../src/server/persistent/store";

let draining=false;
const shutdown=()=>{draining=true;};
process.once("SIGTERM",shutdown);
process.once("SIGINT",shutdown);
async function main(){
 const [mode,id,instant]=process.argv.slice(2);
 assert.equal(process.env.RELAY_TARGET,"test");
 assert.equal(process.env.RELAY_AI_ENABLED,"false");
 assert.equal((await pool().query("select current_database() n")).rows[0].n,"relay_test");
 const options={ids:id?[z.uuid().parse(id)]:undefined,now:instant?z.coerce.number().int().parse(instant):undefined};
 assert(!instant||id);
 if(mode==="stop"||mode==="enable"){
   await transaction(async db=>{
     await ops(db);
     await db.query("update watch_ops set stopped=$1,epoch=epoch+1 where id='local' and stopped<>$1",[mode==="stop"]);
   });
   return;
 }
 if(mode==="inspect"){
   console.log((await pool().query("select state,count(*) from occurrence group by state limit 12")).rows);
   return;
 }
 assert(["tick","worker","loop"].includes(mode));
 for(let count=0;count<300&&!draining;count++){
   if(mode!=="worker")await tick(options);
   if(mode!=="tick"&&!draining){
     await recover(options);
     if(!draining)await attempt(options);
   }
   process.send?.("cycle");
   if(mode!=="loop")break;
   if(!draining)await delay(500);
 }
}
main().catch(()=>{console.error("Local processing unavailable");process.exitCode=1;}).finally(close);
