import type {Objective,Result} from "./contracts";
import {evaluateObjectiveCoverage} from "./coverage";
import {evaluateHypotheses} from "./hypotheses";
import {z} from "zod";

const shape=z.object({id:z.string(),kind:z.string(),title:z.string(),status:z.string(),evidenceRefs:z.array(z.string()),
  attributes:z.object({checks:z.array(z.object({dimension:z.string(),mandatory:z.boolean(),verdict:z.string(),reason:z.string()})).optional(),
    process:z.string().nullish(),field:z.string().optional(),publicationRevision:z.number().optional()}).optional()});

export function inspectRun(goal:Objective,run:Result){
  const rows=run.findings.map(f=>shape.parse(f));
  const suppliers=rows.filter(f=>f.kind==="supplier");
  const hypotheses=suppliers.filter(f=>/^[a-f0-9]{64}$/.test(f.id)).slice(0,100).map(f=>{
    const checks=f.attributes?.checks?.filter(c=>c.mandatory).slice(0,32)??[];
    const claims=checks.length?checks.map((_,i)=>({key:"check-"+i,expected:"true"})):[{key:"scope",expected:"true"}];
    return evaluateHypotheses({hypotheses:[{id:f.id,category:"supplier-feasibility",claims}],
      evidence:checks.map((check,i)=>({claimKey:claims[i].key,evidenceId:f.id,sourceRefDigest:f.id,
        verdict:check.verdict==="PASS"?"supports":check.verdict==="FAIL"?"contradicts":"unknown",
        support:"SELF_DECLARED",freshness:check.reason==="STALE_CLAIM"?"EXPIRED":"CURRENT"}))})[0];
  });
  const done=(cap:string)=>run.tasks.some(t=>t.capability===cap&&t.state==="completed");
  const objectives=goal.categories.includes("comprehensive")?["supplier","capability","capacity","coalition","alternative","commercial","risk","evidence-gap"]:goal.categories;
  const requirements=objectives.map(id=>{
    const met=id==="supplier"?suppliers.some(s=>s.status==="COMPATIBLE"):
      id==="risk"?done("simulation.run")&&rows.some(r=>r.kind==="simulation"):
      id==="evidence-gap"?done("evidence.gaps")&&rows.some(r=>r.kind==="evidence-gap"):
      id==="coalition"?rows.some(r=>r.status==="HYPOTHETICAL_ELIGIBLE"):
      id==="alternative"?rows.some(r=>r.kind==="alternative"&&r.status==="FEASIBLE"):
      id==="commercial"?rows.some(r=>r.kind==="offer"&&r.status==="FEASIBLE"):false;
    return {id,mandatory:true,outcome:met?"met":id==="supplier"&&done("supplier.search")&&!suppliers.some(r=>r.status==="NEEDS_CONFIRMATION")?"not-met":"unknown"};
  });
  const coverage=evaluateObjectiveCoverage({requirements,requiredCapabilities:run.tasks.map(t=>t.capability),
    tasks:run.tasks.map(({capability,state})=>({capability,state})),searchComplete:!run.truncated&&run.state==="completed"&&!!run.tasks.length,
    sourceStale:run.termination==="source-stale",budgetExhausted:run.termination==="budget-exhausted",cancelled:run.state==="cancelled"});
  return {rows,hypotheses,coverage};
}
