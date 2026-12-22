import type {State,Command} from "./contracts";
export type Authority={state:State;revision:number;generation:number;approved:number|null;expiry:number};
export function transition(current:Authority,action:Command["action"],now:number):Authority|null{
  const {state,revision,generation,expiry}=current;
  if(state==="archived")return null;
  const change=(to:State,rev=revision)=>({...current,state:to,generation:generation+1,revision:rev,approved:to==="active"?rev:null});
  if(action==="archive")return change("archived");
  if(action==="edit")return change("draft",revision+1);
  if(now>=expiry||state==="expired")return null;
  if((state==="draft"&&action==="activate")||(state==="paused"&&action==="resume"))return change("active");
  if(state==="active"&&action==="pause")return change("paused");
  if(authorized(current,now)&&["manual","retry","cancel"].includes(action))return current;
  return null;
}
export function authorized(a:Authority,now:number){
  return a.state==="active"&&a.approved===a.revision&&now<a.expiry;
}
