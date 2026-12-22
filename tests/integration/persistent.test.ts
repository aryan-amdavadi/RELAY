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
