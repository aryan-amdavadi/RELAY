import "server-only";
import {differences} from "./changes";
import {principal} from "./authority";
import {currentEvidence} from "../discovery/review";
import {result,type Result} from "../../domain/discovery/contracts";
import {ensure} from "../services/access";
import {fingerprint} from "../intelligence/dna";
import {guard,type Claim} from "./lease";
import {transaction,type DB,clock} from "./store";

export async function finish(db:DB,key:Claim,raw:Result,now?:number){
 const live=await guard(db,key,now);
 if(!live)return false;
 const {w,at}=live,body=result.parse(raw);
 ensure(body.objectiveId===w.definition.goal.id&&["completed","partial"].includes(body.state),409);
 ensure(Buffer.byteLength(JSON.stringify(body))<=524288,422);
 const c=await principal(db,w);
 ensure(c,409);
 await currentEvidence(c,w.definition.goal,body);
 const complete=body.state==="completed"&&!body.truncated;
 const {baseline,changes,notice}=await differences(c,w,body);
 await db.query(`insert into watch_result(job,at,run,body,digest,comparable,notice,baseline,changes)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[key.job,at,body.runId,body,fingerprint(body),complete,notice,baseline,changes]);
 const settled=await db.query("update watch_attempt set finished=$3,units=$4 where job=$1 and fence=$2 and finished is null and reserved>=$4",[key.job,key.fence,at,Math.max(1,body.budgetUsed.steps)]);
 ensure(settled.rowCount===1,409);
 const end=await clock(db,now);
 const closed=await db.query(`update occurrence set state=$2,finished=$3,lease=null,reason=$4
 where id=$1 and state='running' and lease>$3 and fence=$5 and owner=$6`,
 [key.job,complete?"completed":"partial",end,body.termination,key.fence,key.owner]);
 ensure(closed.rowCount&&end<w.expiry,409);
 return true;
}
export const publish=(key:Claim,body:Result,now?:number)=>transaction(db=>finish(db,key,body,now));
