import "server-only";
import {sharedAssumptions} from "./relationships";
import type {Finding} from "../../domain/discovery/orchestrator";
import type {NormalizedObjective} from "../../domain/discovery/normalize";
import {discoverOpportunities} from "../../domain/discovery/opportunities";
import {rankOpportunities} from "../../domain/discovery/rank";
import {fingerprint} from "../intelligence/dna";
import type {resolvePins} from "./engines";

export function checks(row:Finding){
  const input=row.attributes?.checks;
  return Array.isArray(input)?input.map(c=>({dimension:String(c.dimension),mandatory:c.mandatory===true,
    verdict:String(c.verdict),reason:String(c.reason)})):[];
}

export function capacityFinding(row:Finding){
  const observed=checks(row).filter(c=>c.dimension==="capacity");
  const status=observed.some(c=>c.verdict==="FAIL")?"SHORTFALL":
    observed.length&&observed.every(c=>c.verdict==="PASS")?"DECLARED_FIT":"UNKNOWN";
  return {id:row.id,kind:"capacity",title:row.title+" · "+(observed.map(c=>c.reason).join(", ")||"No scoped declaration")+" · no reservation",
    status,evidenceRefs:row.evidenceRefs};
}

export function analyzeFindings(goal:NormalizedObjective,pins:Awaited<ReturnType<typeof resolvePins>>,deps:readonly Finding[]){
  const rows=[...new Map(deps.map(r=>[r.kind+":"+r.id,r])).values()];
  const candidates=rows.filter(r=>r.kind==="supplier").map(r=>({
    id:r.id,name:r.title.slice(0,120),outcome:r.status,evidenceRefs:r.evidenceRefs,checks:checks(r)
  }));
  const coalitions=rows.filter(r=>r.kind==="coalition"&&r.evidenceRefs.length).map(r=>({
    id:fingerprint(r.id),status:r.status,evidenceRefs:r.evidenceRefs.slice(0,32),
    issues:Array.isArray(r.attributes?.issues)?r.attributes.issues.map(i=>String(i.reason).slice(0,160)):[]
  }));
  const simulations=rows.filter(r=>r.kind==="simulation"&&r.attributes?.bottleneck===true).map(r=>({
    id:r.id,risk:"HIGH",description:r.title+" · observed delay or shortage in this case",evidenceRefs:r.evidenceRefs
  }));
  const opportunities=discoverOpportunities({objectiveId:goal.objective.id,quantity:goal.hard.quantity,
    candidates,coalitions,simulations,commercialIssues:[]},fingerprint);
  const records:Finding[]=opportunities.map(o=>({id:o.id,kind:o.kind,title:o.title,status:o.status,
    evidenceRefs:o.evidenceRefs,attributes:{unresolved:o.unresolved}}));
  const combined=sharedAssumptions(goal.objective,rows);
  if(combined)records.push(combined);
  const offer=rows.find(r=>r.kind==="offer");
  if(offer&&pins.offer){
    const {arrivalWindow,now}=pins.offer.input;
    const days=(date:string)=>Math.max(0,Math.round((Date.parse(date)-Date.parse(now.slice(0,10)))/86400000));
    const delivery=arrivalWindow?days(arrivalWindow[1]):null;
    const deadline=goal.hard.deliveryBy?days(goal.hard.deliveryBy):null;
    const cost=offer.attributes?.costPaise;
    const ceiling=goal.hard.maxTotalPaise;
    const weights=goal.objective.ranking;
    // Only observed pricing and arrival headroom are comparable for a single pinned quote.
    const usable=offer.status==="FEASIBLE"&&typeof cost==="number"&&ceiling&&deadline&&deadline<=3650&&
      delivery!==null&&delivery<=deadline&&cost<=ceiling&&(weights.cost+weights.delivery)>0;
    let title="No ranking. Confirm price, delivery, mandatory checks and comparison limits first.";
    if(usable){
      const [score]=rankOpportunities({reference:{maxCostPaise:ceiling,maxDeliveryDays:deadline},
        weights:{cost:weights.cost,delivery:weights.delivery,evidence:0,risk:0},
        candidates:[{id:offer.id,status:"feasible",mandatoryEvidenceComplete:true,costPaise:cost,
          deliveryDays:delivery,evidenceScore:0,riskScore:0}]});
      title="Single eligible quote · headroom "+score.weightedScore+"/100 · cost "+score.scores?.cost+
        " and delivery "+score.scores?.delivery+" weighted "+weights.cost+" to "+weights.delivery+
        ". With cost alone the score is "+score.scores?.cost+"/100. With delivery alone it is "+score.scores?.delivery+
        "/100. Evidence gates eligibility. Comparative risk is unscored.";
    }
    records.push({id:fingerprint(["rank",offer.id]),kind:"ranking",title,status:usable?"SCORED":"WITHHELD",evidenceRefs:offer.evidenceRefs});
  }else records.push({id:fingerprint(["rank",goal.objective.id]),kind:"ranking",title:"No evaluated offer. Technical findings alone cannot support a commercial ranking.",status:"WITHHELD",evidenceRefs:[]});
  return {records:records.slice(0,100),truncated:records.length>100};
}
