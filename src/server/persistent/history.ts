import "server-only";
import {ensure,Denied,type Context} from "../services/access";
import {requireWriter} from "../services/authorization";
import {currentEvidence} from "../discovery/review";
import {result} from "../../domain/discovery/contracts";
import {inspectRun} from "../../domain/discovery/inspection";
import {fingerprint} from "../intelligence/dna";
import {clock,locked,transaction} from "./store";
import {principal} from "./authority";
import {usage} from "./quota";

export async function list(c:Context,offset=0){
 requireWriter(c);
 const at=await clock(c.db);
 const {rows}=await c.db.query(`select id,revision,generation,case when expiry<=$3 and state<>'archived' then 'expired' else state end state
   from watch where org=$1 and actor=$2 order by created desc,id limit 20 offset $4`,[c.org,c.uid,at,offset]);
 return rows as {id:string;revision:number;generation:number;state:string}[];
}
export async function read(c:Context,id:string,offset=0,now?:number){
 requireWriter(c);
 const w=await locked(c.db,id,c),at=await clock(c.db,now);
 const allowed=!!await principal(c.db,w);
 const {definition,revision,generation,due,expiry,skipped}=w;
 const state=expiry<=at&&w.state!=="archived"?"expired":allowed?w.state:"review";
 const base={id,state,generation,revision,expiry,due:state==="active"?due:null,skipped,at};
 if(!allowed)return {...base,reason:"Review access or pinned inputs",entries:[],definition:null};
 const {rows}=await c.db.query(`select j.id,j.kind,j.slot,j.state,j.fence,j.reason,j.ready,j.finished,j.revision,
  r.body,r.changes,r.digest,r.notice,r.ack,r.run,
  (select json_agg(json_build_object('number',fence,'started',started,'finished',finished,'reason',reason,'units',units) order by fence) from watch_attempt where job=j.id) attempts
  from occurrence j left join watch_result r on r.job=j.id where j.intent=$1
  order by j.admitted desc,j.id desc limit 5 offset $2`,[id,offset]);
 const entries=[];
 for(const row of rows){
   const {body,digest,changes,notice,ack,run,...safe}=row;
   const item={...safe,restricted:!!run};
   if(!body||row.revision!==revision||fingerprint(body)!==digest){entries.push(item);continue;}
   try{
     const scan=result.parse(body);
     ensure(scan.objectiveId===definition.goal.id,409);
     await currentEvidence(c,definition.goal,scan);
     const findings=inspectRun(definition.goal,scan).rows;
     entries.push({...item,run,restricted:false,findings,changes,notice,ack,engine:scan.engine,usage:scan.budgetUsed});
   }catch(error){if(!(error instanceof Denied))throw error;entries.push(item);}
 }
 const last=(await c.db.query("select max(finished) at from occurrence where intent=$1 and state='completed'",[id])).rows[0].at;
 return {...base,definition,entries,last,reason:w.reason,quota:await usage(c.db,w,at)};
}
export const cleanup=(now?:number,id?:string)=>transaction(async db=>{
 ensure(process.env.RELAY_TARGET==="test");
 const at=await clock(db,now);
 const changed=await db.query(`with expired as (select r.job from watch_result r join occurrence j on j.id=r.job
  where j.state in ('completed','partial') and j.finished is not null and r.body is not null
  and r.at<$1 and ($2::text is null or j.intent=$2) order by r.at limit 100 for update of r skip locked)
  update watch_result set body=null,changes=null,notice=false where job in(select job from expired)`,[at-30*86400000,id??null]);
 return changed.rowCount;
});
