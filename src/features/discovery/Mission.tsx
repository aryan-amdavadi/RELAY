import type {Objective,Result} from "@/domain/discovery/contracts";
import {inspectRun} from "@/domain/discovery/inspection";

export function Mission({goal,run,act}:{goal:Objective;run:Result;act?:(operation:"draft"|"handoff",selected:string,kind:string)=>void}){
  const {coverage,rows,hypotheses}=inspectRun(goal,run);
  const b=goal.budget;
  const connections=rows.flatMap(r=>r.attributes?.relations??[]);
  const comparisons=rows.filter(r=>["offer","ranking","alternative","negotiation","supplier-evidence-gap","hypothetical-coalition","coalition-evidence-gap"].includes(r.kind));
  const maximum={steps:b.maxSteps,candidates:b.maxCandidates,graphNodes:b.maxGraphNodes,simulations:b.maxSimulations,alternatives:b.maxAlternativeEvaluations,negotiations:b.maxNegotiationEvaluations};
  return <>
    <h3>Objective coverage · {coverage.percentage}%</h3>
    <progress aria-label="Objective coverage" value={coverage.percentage} max={100}/>
    <p>{coverage.explanation} {coverage.missingRequirements.join(", ")} · {coverage.searchComplete?"Authorized search complete":"Search incomplete"}</p>
    <details><summary>Coverage by category</summary>
      <ul>{coverage.requirements.map(r=><li key={r.id}>{r.id} · {r.outcome}</li>)}</ul>
      <p>Remaining tasks · {coverage.remainingTasks} · Required approvals · {coverage.approvals.join(", ")||"none"}</p>
    </details>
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
    <details><summary>Evidence graph · {run.evidence.length} references</summary>
      <p>Each path starts at an authorized source and ends at the finding it informed.</p>
      <ul>{connections.map((edge,i)=><li key={i}>{edge.from} → {edge.relation} → {edge.to}</li>)}</ul>
      <ol>{run.evidence.map((e,i)=><li key={i}>{String(e.ref)} → {run.tasks.find(t=>t.id===e.task)?.capability} → {rows.find(r=>r.id===e.subject&&r.kind===e.kind)?.title}</li>)}</ol>
    </details>
    <details><summary>Opportunity comparison</summary>
      {!rows.some(r=>r.kind==="offer"&&r.status==="FEASIBLE")&&<p>No confirmed feasible offer. Commercial ranking is unavailable.</p>}
      <ul>{comparisons.map((r,i)=><li key={i}>{r.kind} · {r.title} · {r.status}</li>)}</ul>
    </details>
    {run.truncated&&<p>Search results were limited. Other options may exist.</p>}
    <h3>Findings and evidence · {rows.length}</h3>
    {rows.map((f,i)=>{
      const hypothesis=f.kind==="supplier"?hypotheses.find(h=>h.hypothesisId===f.id):undefined;
      return <details key={i}><summary>{f.kind} · {f.title} · {f.status}</summary>
        {act&&f.kind==="supplier"&&f.status!=="CONFLICT"&&goal.permittedCapabilities.includes("clarification.recommend")&&f.attributes?.checks?.some(c=>c.mandatory&&c.verdict==="UNKNOWN")&&<button className="secondary" onClick={()=>act("draft",f.id,f.kind)}>Save unsent Scout clarification</button>}
        {act&&["COMPATIBLE","HYPOTHETICAL_ELIGIBLE","FEASIBLE","completed"].includes(f.status)&&<button className="secondary" onClick={()=>act("handoff",f.id,f.kind)}>Prepare advisory review</button>}
        {hypothesis&&<p>Supplier feasibility · {hypothesis.status} · {hypothesis.explanation}</p>}
        {!!f.attributes?.affectedCandidates?.length&&<p>Mandatory check unresolved for {f.attributes.affectedCandidates.map(id=>rows.find(r=>r.id===id)?.title??id.slice(0,8)).join(", ")}. Feasibility needs confirmation.</p>}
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
