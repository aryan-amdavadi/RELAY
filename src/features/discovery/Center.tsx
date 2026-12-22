"use client";
import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {categories,capabilities,sources,objective,type Objective,type Result,type Task} from "@/domain/discovery/contracts";
import type {Omission} from "@/domain/discovery/decompose";
import type {Scope} from "../workspaces/client";
import { Mission } from "./Mission";
import "./center.css";

type Preview={tasks:Task[];omissions:Omission[]};
type Props={scope:Scope;initial:Objective;writable:boolean;saved:Objective[];summary:string};
const limits = {maxTasks:100,maxSteps:256,maxCandidates:500,maxGraphNodes:256,maxSearchDepth:12,maxDurationMs:30000,
  maxSimulations:12,maxAlternativeEvaluations:32,maxNegotiationEvaluations:32};
const label=(key:string)=>key.replace(/^max/,"").replace(/([A-Z])/g," $1").replaceAll(/[.-]/g," ").trim();

const subscribe=()=>()=>{};
export function Center({scope,initial,writable,saved,summary}:Props){
  const interactive=useSyncExternalStore(subscribe,()=>true,()=>false);
  const [goal,setGoal]=useState(initial),[library,setLibrary]=useState(saved);
  const [plan,preview]=useState<Preview>(),[results,show]=useState<Result[]>([]);
  const [busy,setBusy]=useState(""),[notice,say]=useState("Review your permissions and limits before running discovery.");
  const [draft,setDraft]=useState<string[]>([]),[handoff,setHandoff]=useState<{title:string;href:string}>();
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  const stored=library.some(x=>x.id===goal.id&&x.revision===goal.revision);
  const latest=library.filter(x=>x.id===goal.id).reduce((n,x)=>Math.max(n,x.revision),0);
  function edit(next:Objective){
    setDraft([]);setHandoff(undefined);preview(undefined);show([]);setGoal(next);say("Review the updated scope.");
  }
  async function request(operation:"open"|"save"|"run"|"view"|"draft"|"handoff"|"export",target=goal,selection:object={},print=false){
    if(active.current)return;
    const parsed=objective.safeParse(target);
    if(!parsed.success){say("Check your limits and select at least one capability. Each source needs both an ID and revision.");return;}
    const controller=new AbortController();
    active.current=controller;
    setDraft([]);setHandoff(undefined);setBusy(operation);
    say(operation==="run"?"Running the approved tasks…":"Checking workspace permissions and source revisions…");
    try{
      const res=await fetch("/api/discovery",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...scope,data:{operation,...selection,objective:parsed.data,request:operation==="save"?crypto.randomUUID():undefined,runRequest:operation==="run"?crypto.randomUUID():undefined}}),signal:controller.signal});
      if(!res.ok)throw Error(res.status===409?"Source or revision changed. Reload before continuing.":res.status===422?"The objective conflicts with the confirmed requirement or source permissions.":res.status<500?"Access unavailable. Check your workspace.":"Discovery unavailable. Reload to check saved revisions.");
      const response=await res.json();
      if(controller.signal.aborted)return;
      if(operation==="draft"){setDraft(response.action.draft.questions);say("Unsent Scout draft saved. Review it in Inquiries.");}
      if(operation==="handoff"){setHandoff(response.action.handoff);say("Advisory review ready. No commercial action taken.");}
      if(operation==="export"){
        const body=JSON.stringify(response,null,2);
        if(print){
          const popup=window.open("","_blank");
          if(!popup)throw Error("Allow a print window for this report.");
          popup.opener=null;
          const pre=popup.document.createElement("pre");
          pre.style.whiteSpace="pre-wrap";pre.style.overflowWrap="anywhere";
          pre.textContent="RELAY · Private discovery report\n"+body;
          popup.document.body.append(pre);popup.print();
        }else{
          const url=URL.createObjectURL(new Blob([body],{type:"application/json"}));
          const a=document.createElement("a");a.href=url;a.download="discovery.json";a.click();URL.revokeObjectURL(url);
        }
        say("Private report prepared.");
      }
      if(operation==="open"){preview(response);say(response.tasks.length?"Plan ready for review.":"No permitted tasks. Review omitted capabilities.");}
      if(operation==="save"){setLibrary([parsed.data,...library]);say("Private objective saved.");}
      if(operation==="run"){show([response.result,...results]);say("Run "+response.result.revision+" · "+label(response.result.termination));}
      if(operation==="view"){show(response.history);say(response.history.length?"Private history loaded.":"No saved runs for this revision.");}
    }catch(error){
      if(!controller.signal.aborted){preview(undefined);show([]);say(error instanceof Error && !(error instanceof TypeError)?error.message:"Connection interrupted. Reload to check saved revisions.");}
    }finally{if(active.current===controller){active.current=null;setBusy("");}}
  }
  return <div className="discovery">
    <section className="panel block-pad">
      <p className="eyebrow">Confirmed requirement · Private analysis</p>
      <h2>{summary}</h2><a href="/discovery">Change requirement</a>
      <p>Each run ends with this request. No supplier is contacted and no capacity is reserved.</p>
      <label>Saved objective
        <select disabled={!!busy} value={stored?goal.id+goal.revision:""} onChange={e=>{
          const next=library.find(x=>x.id+x.revision===e.target.value);
          edit(next??{...initial,id:crypto.randomUUID()});if(next)void request("view",next);
        }}><option value="">New objective</option>{library.map(x=><option key={x.id+x.revision} value={x.id+x.revision}>{x.categories.join(", ")} · {x.id.slice(0,8)} · revision {x.revision}</option>)}</select>
      </label>
      {stored&&writable&&<button disabled={!!busy} className="secondary" onClick={()=>edit({...goal,revision:latest+1})}>Create revision {latest+1}</button>}
    </section>
    <fieldset disabled={!!busy||stored||!writable} className="panel block-pad">
      <legend>Discovery scope</legend>
      <label>Objective category<select value={goal.categories[0]} onChange={e=>edit({...goal,categories:[e.target.value as Objective["categories"][number]]})}>
        {categories.map(k=><option key={k} value={k}>{label(k)}</option>)}</select></label>
      <details open><summary>Permitted sources</summary><div className="choices">
      {sources.map(k=><label key={k}><input type="checkbox" checked={goal.permittedSources.includes(k)} disabled={k==="inquiry"} onChange={e=>edit({...goal,permittedSources:e.target.checked?[...goal.permittedSources,k]:goal.permittedSources.filter(x=>x!==k)})}/>{label(k)}</label>)}
      </div></details>
      <details open><summary>Permitted capabilities</summary><div className="choices">
      {capabilities.map(k=><label key={k}><input type="checkbox" checked={goal.permittedCapabilities.includes(k)} onChange={e=>edit({...goal,permittedCapabilities:e.target.checked?[...goal.permittedCapabilities,k]:goal.permittedCapabilities.filter(x=>x!==k)})}/>{label(k)}</label>)}
      </div></details>
      <details><summary>Optional source revisions</summary>
        <p>Plan, saved simulation and alternative revisions use this requirement. Enter a delivered inquiry ID and response number for an offer, or add its saved negotiation session and revision. Enable each matching source and capability above.</p>
        {(["fulfillmentPlan","simulation","alternative","offer","negotiation"] as const).map(k=><div className="choices" key={k}>
          {(k==="offer"||k==="negotiation")&&<label>{k} ID<input value={goal[`${k}Id`]??""} onChange={e=>edit({...goal,[k+"Id"]:e.target.value||undefined})}/></label>}
          <label>{label(k)} revision<input type="number" min={1} value={goal[`${k}Revision`]??""} onChange={e=>{
            const revision=Number(e.target.value)||undefined;
            edit({...goal,[k+"Revision"]:revision,...(k==="offer"||k==="negotiation"?{}:{[k+"Id"]:revision?goal.inquiryId:undefined})});
          }}/></label>
        </div>)}
      </details>
      <details><summary>Ranking preferences</summary>
        <p>Only eligible quotes with comparable cost and delivery limits receive a headroom score. Technical checks remain mandatory.</p>
        {(["cost","delivery"] as const).map(k=><label key={k}>{label(k)} weight<input type="number" min={0} max={100}
          value={goal.ranking[k]} onChange={e=>edit({...goal,ranking:{...goal.ranking,[k]:Number(e.target.value)}})}/></label>)}
      </details>
      <details open><summary>Execution limits</summary><div className="choices">
      {(Object.keys(limits) as (keyof typeof limits)[]).map(k=><label key={k}>{label(k)}<input type="number" min={k==="maxDurationMs"?100:limits[k]===12&&k!=="maxSearchDepth"||k.endsWith("Evaluations")?0:1} max={limits[k]} value={goal.budget[k]} onChange={e=>edit({...goal,budget:{...goal.budget,[k]:Number(e.target.value)}})}/></label>)}
      </div></details>
    </fieldset>
    <div className="tools">
      <button className="secondary" disabled={!interactive||!!busy} onClick={()=>request("open")}>Review plan</button>
      {writable&&!stored&&<button className="solid" disabled={!!busy||!plan?.tasks.length} onClick={()=>request("save")}>Save objective</button>}
      {writable&&stored&&<button className="solid" disabled={!!busy||!plan?.tasks.length||latest!==goal.revision} onClick={()=>request("run")}>Authorize one run</button>}
      {busy&&<button className="secondary" onClick={()=>{active.current?.abort();active.current=null;setBusy("");show([]);preview(undefined);say("Request cancelled. Check saved history before retrying.");}}>Cancel request</button>}
    </div>
    <p role="status">{notice}</p>
    {draft.length>0&&<section className="panel block-pad"><h3>Unsent Scout clarification</h3>{draft.map((q,i)=><p key={i}>{q}</p>)}<a href={"/inquiries?side=buyer"}>Review in Scout</a></section>}
    {handoff&&<a href={handoff.href}>Open advisory review · {handoff.title}</a>}
    {plan&&<section className="panel block-pad"><h2>Plan review</h2>
      <p>Within your grants and limits, new evidence may add a clarification review, split allocation check, alternative or private negotiation analysis.</p>
      {plan.tasks.map((t,i)=><p key={t.id}><strong>{i+1}. {label(t.capability)}</strong> · {t.reason}</p>)}
      {plan.omissions.map(o=><p key={o.capability}>Omitted {label(o.capability)} · {label(o.reason)}</p>)}
    </section>}
    {results.map(r=><section className="panel block-pad" key={r.runId}><h2>Run {r.revision} · {r.state}</h2>
      <p>{r.completedTasks} of {r.tasks.length} tasks completed · {label(r.termination??"unknown")}</p>
      {!r.findings.length&&<p>No findings. Feasibility remains unconfirmed.</p>}
      <div className="tools">
        <button disabled={!!busy} onClick={()=>request("export",goal,{runId:r.runId})}>Download JSON</button>
        <button disabled={!!busy} onClick={()=>request("export",goal,{runId:r.runId},true)}>Print report</button>
      </div>
      <Mission goal={goal} run={r} act={writable&&!busy&&results[0]===r&&latest===goal.revision&&r.state==="completed"?(operation,selected,kind)=>request(operation,goal,{runId:r.runId,selected,kind}):undefined}/>
    </section>)}
  </div>;
}
