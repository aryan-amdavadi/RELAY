import "server-only";
import type {DB,Watch} from "./store";
export const windowMs=3600000;
export async function usage(db:DB,w:Watch,at:number){
 const {rows:[r]}=await db.query(`select count(*)::int tenant,
   count(*) filter(where j.intent=$2)::int personal,
   count(*) filter(where a.finished is null)::int running,
   coalesce(sum(a.units),0)::int units,
   coalesce(sum(a.units) filter(where j.intent=$2),0)::int own,
   min(a.started) oldest
   from watch_attempt a join occurrence j on a.job=j.id join watch w on w.id=j.intent
   where w.org=$1 and (a.started>$3 or a.finished is null)`,[w.org,w.id,at-windowMs]);
 return {tenant:Number(r.tenant),personal:Number(r.personal),running:Number(r.running),
   units:Number(r.units),own:Number(r.own),rollover:r.oldest===null?null:Number(r.oldest)+windowMs};
}
// Serialize check and debit with the control row. Unknown consumption is never refunded.
export async function reserve(db:DB,w:Watch,job:string,at:number){
 const q=await usage(db,w,at),cost=w.definition.goal.budget.maxSteps;
 const busy=q.running>=2;
 if(!busy&&q.tenant<20&&q.personal<6&&q.units+cost<=3072&&q.own+cost<=1024)return cost;
 const ready=busy?at+5000:Math.max(at+1000,q.rollover??at+windowMs);
 await db.query("update occurrence set ready=$2,reason='quota',state='retry' where id=$1",[job,ready]);
 return null;
}
