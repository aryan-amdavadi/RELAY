import "server-only";
import {buildCapabilityGraph,publishedClaim} from "../../domain/discovery/capability-graph";
import {composeIntelligence} from "../../domain/discovery/compose";
import type {Objective} from "../../domain/discovery/contracts";
import type {Finding} from "../../domain/discovery/orchestrator";
import type {Publication} from "../matching/sources";
import {fingerprint} from "../intelligence/dna";

export function manufacturing(publications:Publication[],asOf:string){
  let incomplete=false;
  const claims=publications.flatMap(p=>p.claims.slice(0,32).flatMap(k=>{
    const claim=publishedClaim.safeParse({supplierRef:p.ref,supplierName:p.name,publicationRevision:p.version,
      claimName:k.name,process:k.process,products:k.products,materials:k.materials,upstream:[],
      support:k.support,conditions:k.conditions,execution:k.execution,observed:k.observed,expiry:k.expiry});
    if(!claim.success){incomplete=true;return [];}
    return [claim.data];
  }));
  const graph=buildCapabilityGraph(claims.slice(0,500),fingerprint,{maxNodes:64,maxEdges:128,asOf});
  const labels=new Map(graph.nodes.map(n=>[n.id,n.label]));
  const relations=graph.edges.map(e=>({from:labels.get(e.from)!,to:labels.get(e.to)!,relation:e.relation,ref:e.evidenceRef}));
  return {relations,truncated:incomplete||claims.length>500||graph.truncated||publications.some(p=>p.claims.length>32)};
}

export function sharedAssumptions(g:Objective,rows:Finding[]){
  const engines=(["simulation","alternative","negotiation"] as const).flatMap(kind=>{
    const reports=rows.filter(r=>r.kind===kind);
    if(!reports.length)return [];
    const commercial=kind==="negotiation";
    const sourceId=commercial?g.negotiationId:g.fulfillmentPlanId;
    const sourceRevision=commercial?g.negotiationRevision:g.fulfillmentPlanRevision;
    const evidenceRefs=reports.flatMap(r=>r.evidenceRefs).slice(0,32);
    const assumptions=[{key:"quantity-unit",claimDigest:fingerprint([g.quantity,g.unit]),verdict:"supports",evidenceRefs}];
    if(!commercial)assumptions.push({key:"plan",claimDigest:fingerprint([sourceId,sourceRevision]),verdict:"supports",evidenceRefs});
    return [{engine:kind==="alternative"?"alternatives":kind,sourceId,sourceRevision,cancelled:false,assumptions,
      findings:reports.map(r=>({id:r.id,category:commercial?"commercial":kind==="simulation"?"operational-risk":"alternative",
        status:r.status==="FEASIBLE"?"feasible":r.status==="CONFLICT"?"infeasible":r.status==="CONDITIONAL"?"conditional":"insufficient-evidence",
        evidenceRefs:r.evidenceRefs}))}];
  });
  if(!engines.length)return;
  const combined=composeIntelligence({engines,requireAllEngines:g.categories.includes("comprehensive")});
  return {id:fingerprint(combined),kind:"engine-scope",title:"Quantity, unit and applicable plan pins · "+combined.explanation,
    status:combined.status,evidenceRefs:[...new Set(combined.assumptions.flatMap(a=>a.evidenceRefs))],
    attributes:{unresolved:[...combined.conflicts,...combined.missingEngines.map(k=>"No "+k+" result")]}};
}
