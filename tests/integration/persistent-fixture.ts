import {run} from "./helpers";
import {brief} from "./scout-fixtures";
import {discovery} from "../../src/server/discovery/service";
import {mutate} from "../../src/server/persistent/store";
import {objective} from "../../src/domain/discovery/contracts";
import {definition} from "../../src/domain/persistent/contracts";
export const start=Date.parse("2027-01-01T03:30:00Z"),day=86400000;
export async function enrolled(active=true,source=brief(),patch:object={}){
 const {a,id:inquiryId}=await source;
 const goal=objective.parse({id:crypto.randomUUID(),revision:1,inquiryId,quantity:150,unit:"boxes",categories:["supplier"],
   permittedSources:["inquiry","authorized-suppliers","published-capabilities"],permittedCapabilities:["supplier.search","evidence.gaps"],budget:{maxCandidates:200},...patch});
 await run(a,c=>discovery(c,{operation:"save",objective:goal,request:crypto.randomUUID()}));
 const d=definition.parse({version:1,goal,policy:"refresh-publications-pin-commercial-v1",schedule:{
   version:1,start:new Date(start).toISOString(),expiry:new Date(start+10*day).toISOString(),zone:"Asia/Kolkata",cadence:{kind:"daily",time:"09:00"}}});
 const id=crypto.randomUUID(),request=crypto.randomUUID();
 const create={action:"create",definition:d,revision:0,generation:0,request,id};
 const call=(action:string,extra:object={},at=start)=>run(a,c=>mutate(c,{action,id,revision:1,generation:2,request:crypto.randomUUID(),...extra},at));
 await call("create",create);
 if(active)await call("activate",{generation:1});
 return {a,id,call,goal,create,d};
}
