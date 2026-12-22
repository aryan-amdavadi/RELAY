import "server-only";
import type {Objective,Result} from "../../domain/discovery/contracts";
import {inspectRun} from "../../domain/discovery/inspection";
import {ensure,type Context} from "../services/access";
import {resource} from "../services/authorization";
import {matching} from "../matching/service";
import {create} from "../scout/threads";
import {fingerprint} from "../intelligence/dna";
import {searchAuthorizedSuppliers} from "./adapters";
import {plans} from "../coalition/plans";

export async function currentEvidence(c:Context,g:Objective,r:Result){
  const supplier=r.tasks.find(t=>["supplier.search","capability.search"].includes(t.capability)&&t.state==="completed");
  if(supplier){
    const fresh=await searchAuthorizedSuppliers(c,g,supplier.input);
    const index=new Map(fresh.records.map(f=>[f.id,f]));
    for(const row of r.findings){
      if(!["supplier","capability","capacity"].includes(String(row.kind)))continue;
      const current=index.get(String(row.id));
      ensure(current,409);
      if(row.kind==="supplier")ensure(fingerprint(row)===fingerprint(current),409);
      if(row.kind==="capability"){
        const attrs=row.attributes as {publicationRevision:number;checks?:unknown};
        ensure(attrs.publicationRevision===current.attributes.publicationRevision&&
          (!attrs.checks||fingerprint(attrs.checks)===fingerprint(current.attributes.checks)),409);
      }
    }
  }
  const coalitions=r.findings.filter(f=>f.kind==="coalition");
  if(coalitions.length){
    const preview=await plans(c,{operation:"preview",id:g.inquiryId,recipe:{}});
    ensure(preview.source&&coalitions.every(f=>(f.attributes as {stamp:string}).stamp===preview.source?.stamp),409);
  }
}

export async function review(c:Context,g:Objective,r:Result,operation:string,selected?:string,kind?:string){
  const brief=await resource(c,g.inquiryId);
  const {rows,coverage,hypotheses}=inspectRun(g,r);
  if(operation==="export"){
    ensure(brief.creator===c.uid,403);
    return {report:{objective:g,engine:r.engine,revision:r.revision,state:r.state,termination:r.termination,
      tasks:r.tasks,policy:r.decisions,revisions:r.revisions,findings:rows,evidence:r.evidence,hypotheses,coverage,budget:r.budgetUsed}};
  }
  ensure(!g.requiredApprovals.length&&r.state==="completed"&&selected&&kind,409);
  const row=rows.find(f=>f.id===selected&&f.kind===kind);
  ensure(row,404);
  if(operation==="draft"){
    ensure(row.kind==="supplier"&&row.status!=="CONFLICT"&&row.attributes?.checks?.some(k=>k.mandatory&&k.verdict==="UNKNOWN")&&g.permittedCapabilities.includes("clarification.recommend"),403);
    const base={id:g.inquiryId,revision:brief.revision,version:brief.version,limit:50 as const};
    const {state,run}=await matching(c,{...base,action:"start"});
    const draft=await create(c,{campaign:"Discovery "+r.runId,target:{...base,state,run,ref:row.id},
      settings:{purpose:"CAPABILITY_CLARIFICATION",budget:false,city:false,deadline:false,specs:false}});
    return {draft:{status:"UNSENT",questions:draft.visible.questions.map(q=>q.prompt),href:"/inquiries"}};
  }
  const links:Record<string,string>={
    supplier:"/requirements/"+g.inquiryId,coalition:"/coalitions?brief="+g.inquiryId,
    simulation:"/simulation?brief="+g.inquiryId+"&plan="+g.fulfillmentPlanRevision,
    alternative:"/alternatives?brief="+g.inquiryId+"&plan="+g.fulfillmentPlanRevision,
    offer:"/inquiries?offers="+g.inquiryId,negotiation:"/inquiries?offers="+g.inquiryId
  };
  ensure(links[row.kind]&&["COMPATIBLE","HYPOTHETICAL_ELIGIBLE","FEASIBLE","completed"].includes(row.status),409);
  return {handoff:{status:"Advisory review only",href:links[row.kind],title:row.title,revision:r.revision}};
}
