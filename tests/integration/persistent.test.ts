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
