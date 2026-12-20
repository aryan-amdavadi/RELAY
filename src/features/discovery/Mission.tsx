import type {Objective,Result} from "@/domain/discovery/contracts";
import {inspectRun} from "@/domain/discovery/inspection";

export function Mission({goal,run,act}:{goal:Objective;run:Result;act?:(operation:"draft"|"handoff",selected:string,kind:string)=>void}){
  const {coverage,rows,hypotheses}=inspectRun(goal,run);
  const b=goal.budget;
  const maximum={steps:b.maxSteps,candidates:b.maxCandidates,graphNodes:b.maxGraphNodes,simulations:b.maxSimulations,alternatives:b.maxAlternativeEvaluations,negotiations:b.maxNegotiationEvaluations};
  return <>
    <h3>Objective coverage · {coverage.percentage}%</h3>
    <progress aria-label="Objective coverage" value={coverage.percentage} max={100}/>
    <p>{coverage.explanation} {coverage.missingRequirements.join(", ")} · {coverage.searchComplete?"Authorized search complete":"Search incomplete"}</p>
    <details><summary>Task timeline and dependencies</summary>
      <ol>{run.tasks.map((t,i)=><li key={t.id}><strong>{i+1}. {t.capability} · {t.state}</strong>
        <p>{t.reason}</p><p>Depends on {t.dependencies.map(id=>run.tasks.find(x=>x.id===id)?.capability).join(", ")||"no earlier task"} · {run.decisions?.find(d=>d.taskId===t.id)?.reason??"No policy decision"} · {t.error??t.outputReferences.length+" outputs"}</p>
      </li>)}</ol>
      {run.revisions?.map(r=><p key={r.revision}>Plan revision {r.revision} · {r.reason} · {r.evidenceRefs.length} references</p>)}
    </details>
    <details><summary>Resource reservations</summary>
      {Object.entries(run.budgetUsed).map(([key,value])=>{
        const cap=maximum[key as keyof typeof maximum];
        return <div key={key}>{key} · {value} / {cap} {cap>0&&<progress aria-label={key} value={value} max={cap}/>}</div>;
      })}
    </details>
    <h3>Findings and evidence · {rows.length}</h3>
    {rows.map((f,i)=>{
      const hypothesis=f.kind==="supplier"?hypotheses.find(h=>h.hypothesisId===f.id):undefined;
      return <details key={i}><summary>{f.kind} · {f.title} · {f.status}</summary>
        {act&&f.kind==="supplier"&&goal.permittedCapabilities.includes("clarification.recommend")&&f.attributes?.checks?.some(c=>c.mandatory&&c.verdict==="UNKNOWN")&&<button className="secondary" onClick={()=>act("draft",f.id,f.kind)}>Save unsent Scout clarification</button>}
        {act&&["COMPATIBLE","HYPOTHETICAL_ELIGIBLE","FEASIBLE","completed"].includes(f.status)&&<button className="secondary" onClick={()=>act("handoff",f.id,f.kind)}>Prepare advisory review</button>}
        {hypothesis&&<p>Supplier feasibility · {hypothesis.status} · {hypothesis.explanation}</p>}
        {f.attributes?.unresolved?.map((value,j)=><p key={j}>Unresolved · {value}</p>)}
        {f.attributes?.assignments?.map((a,j)=><p key={j}>{a.task} · {a.name} · {a.count} units, hypothetical</p>)}
        {Object.entries(f.attributes?.counts??{}).map(([name,count])=><p key={name}>{name} · {count}</p>)}
        {f.attributes?.process&&<p>Published process · {f.attributes.process}</p>}
        {f.attributes?.checks?.map((c,j)=><p key={j}>{c.dimension} · {c.mandatory?"Required":"Preferred"} · {c.verdict} · {c.reason}</p>)}
        {f.evidenceRefs.map((ref,j)=><p key={j}>Source {j+1} · {ref} {f.attributes?.publicationRevision&&" · revision "+f.attributes.publicationRevision}</p>)}
      </details>;
    })}
  </>;
}
