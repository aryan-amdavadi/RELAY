import type {Result} from "../discovery/contracts";
export type Observation={key:string;value:string;revision:number|null;positive:boolean;failed:boolean;unknown:boolean;contradiction:boolean};
export type Difference={kind:string;key:string;before:Observation|null;after:Observation};
export type Comparison={summary:string;items:Difference[]};
type Scan=Pick<Result,"findings"|"state"|"truncated"|"engine"|"objectiveId">;
function observations(run:Scan){
 const map=new Map<string,Observation>();
 for(const row of run.findings){
   const {kind,id,status,title}=row;
   if(!["supplier","ranking","capacity","capability","offer","coalition","simulation","alternative","negotiation"].includes(String(kind)))continue;
   const attrs=row.attributes as {publicationRevision?:number;checks?:{dimension:string;mandatory:boolean;verdict:string;reason:string}[];costPaise?:number}|undefined;
   const key=kind==="ranking"?"ranking":kind+":"+id;
   const checks=(attrs?.checks??[]).filter(c=>c.mandatory).map(c=>[c.dimension,c.verdict,c.reason].join(" ")).sort();
   const value=[status,kind==="ranking"?title:"",attrs?.costPaise!==undefined?attrs.costPaise+" paise":"",...checks].filter(Boolean).join(" · ");
   map.set(key,{key,value,revision:attrs?.publicationRevision??null,
    positive:["COMPATIBLE","FEASIBLE","HYPOTHETICAL_ELIGIBLE","DECLARED_FIT"].includes(String(status)),
    failed:["CONFLICT","SHORTFALL","INFEASIBLE"].includes(String(status)),
    unknown:checks.some(c=>c.includes(" UNKNOWN ")),contradiction:/DISPUTED|CONTRADICTION/.test(value)});
 }
 return map;
}
export const complete=(r:Scan)=>r.state==="completed"&&!r.truncated;
export function compare(current:Scan,previous?:Scan,reset=false):Comparison{
 const items:Difference[]=[];
 if(!complete(current))return {summary:"Incomplete coverage. Missing observations remain unknown.",items};
 if(!previous||!complete(previous)||previous.engine!==current.engine||previous.objectiveId!==current.objectiveId)
   return {summary:reset||previous?"New baseline after scope, engine or access change":"First observation",items};
 const prior=observations(previous),fresh=observations(current);
 for(const [key,after] of fresh){
   const before=prior.get(key)??null;
   if(before?.value===after.value)continue;
   if(!before&&!after.positive)continue;
   const kind=key==="ranking"?"Ranking changed":after.contradiction?"New contradiction":
    after.positive&&!before?.positive?"Newly supported opportunity":
    before?.positive&&after.failed?"Confirmed loss of eligibility":
    before?.unknown&&!after.unknown&&!after.failed?"Resolved gap":"Evidence changed";
   items.push({key,before,after,kind});
 }
 items.sort((a,b)=>a.key.localeCompare(b.key));
 const missing=[...prior.keys()].some(k=>!fresh.has(k));
 return {summary:(items.length?items.length+" material changes":"Unchanged")+(missing?". Missing observations remain unknown.":""),items:items.slice(0,50)};
}
