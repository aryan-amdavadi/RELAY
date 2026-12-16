import {library} from "../../../server/services/library";
import {identity,sameOrigin} from "../../../server/auth";
import {workspace,Denied,ensure,type Context} from "../../../server/services/access";
import {write,detail,autosave} from "../../../server/services/requirements";
import {team,teamAction} from "../../../server/services/teams";
import {z} from "zod";
const payload=z.strictObject({org:z.uuid(),actor:z.string().max(128),action:z.looseObject({type:z.string()})});
async function dispatch(c:Context,a:z.infer<typeof payload>["action"]){
 if(a.type==="list")return library(c,a);
 if(teamAction.safeParse(a).success)return {org:await team(c,a)};
 if(a.type==="latest")return detail(c,z.uuid().parse(a.id));
 const id=a.type==="autosave"?await autosave(c,a):await write(c,a);
 return a.type==="delete"?{}:detail(c,id);
}
export async function POST(req:Request){
 const headers={"Cache-Control":"private, no-store"};
 try{
   ensure(sameOrigin(req));
   const id=await identity(req.headers);ensure(id,401);
   const input=payload.parse(await req.json());
   ensure(input.actor===id.uid,401);
   const data=await workspace(id,input.org,c=>dispatch(c,input.action));
   return Response.json(data,{headers});
 }catch(e){
   const status=e instanceof Denied?e.status:e instanceof z.ZodError||e instanceof SyntaxError?422:500;
   return new Response(null,{status,headers});
 }
}
