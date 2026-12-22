import "server-only";
import {Denied,ensure,type Context} from "../services/access";
import {approvedSource,invalidate,type DB,type Watch} from "./store";

// No session impersonation. Only the stored principal in the original organization may execute.
export async function principal(db:DB,w:Watch):Promise<Context|null>{
 const {rows:[member]}=await db.query(`select m.role,o.personal,u."emailVerified" verified from membership m
 join "user" u on u.id=m.uid join organization o on o.id=m.org
 where m.org=$1 and m.uid=$2 and m.role in ('OWNER','ADMIN','MEMBER')
 and (o.personal is null or o.personal=m.uid) for share of m,u`,[w.org,w.actor]);
 if(!member)return null;
 const c={org:w.org,uid:w.actor,sid:"",db,email:"",name:"",role:member.role,personal:!!member.personal,verified:member.verified};
 try{
   ensure(await approvedSource(c,w.definition)===w.stamp,409);
   return c;
 }catch(e){if(e instanceof Denied)return null;throw e;}
}
export async function valid(db:DB,w:Watch,at:number){
 if(await principal(db,w))return true;
 await invalidate(db,w.id,at,"review");
 await db.query("update watch set state='review',generation=generation+1,approved=null,due=null,reason='Access or pinned input changed' where id=$1",[w.id]);
 return false;
}
