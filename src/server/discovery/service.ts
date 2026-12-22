import "server-only";
import {inspectRun} from "../../domain/discovery/inspection";
import {analyzeFindings,capacityFinding} from "./analysis";
import {currentEvidence,review} from "./review";
import {intelligence} from "./engines";
import { z } from "zod";
import { objective } from "../../domain/discovery/contracts";
import { normalizeObjective } from "../../domain/discovery/normalize";
import { decompose } from "../../domain/discovery/decompose";
import { planTasks } from "../../domain/discovery/planner";
import { executeDiscovery } from "../../domain/discovery/orchestrator";
import { evaluatePolicy } from "../../domain/discovery/policy";
import { getCapability } from "../../domain/discovery/registry";
import { analyzeEvidenceGaps } from "../../domain/discovery/gaps";
import { fingerprint } from "../intelligence/dna";
import { ensure, type Context } from "../services/access";
import { requireWriter } from "../services/authorization";
import { resolve } from "./context";
import { history } from "./history";
import { searchAuthorizedSuppliers } from "./adapters";
import { discoverCoalitions } from "./coalitions";

export const command = z.strictObject({
  operation: z.enum(["open", "save", "run", "view","export","draft","handoff"]),
  runId:z.uuid().optional(), selected:z.string().max(256).optional(),kind:z.string().max(64).optional(),
  objective: z.unknown(),
  request: z.uuid().optional(),
  runRequest: z.uuid().optional(),
});

const finding = (id: string, kind: string, title: string, status: string, evidenceRefs: string[], attributes: Record<string, unknown> = {}) => ({ id, kind, title, status, evidenceRefs, attributes });

/** Authorized synchronous Phase 13 workspace service; execution and persistence share the workspace transaction. */
export async function discovery(c: Context, raw: unknown, abort: () => boolean = () => false, background?:{beforeCapability:()=>Promise<void>}) {
  const request = command.parse(raw);
  ensure(!background||request.operation==="run",409);
  const goal = objective.parse(request.objective);
  ensure(!abort(),409);
  if(!["open","view","export"].includes(request.operation))requireWriter(c);
  const authorized = await resolve(c, goal);
  const normalized = normalizeObjective(goal, authorized.source);
  ensure(normalized.ok, 422);
  // Do not silently drop extra constraints that the confirmed matching projection cannot prove.
  ensure(!goal.materials.length&&!goal.manufacturing.length&&!goal.certifications.length&&!goal.requiredCapabilities.length&&
    !goal.commercial.prohibitedChanges.length&&goal.minEvidenceFreshnessDays===365&&
    (!goal.deliveryBy||goal.deliveryBy===authorized.source.deliveryBy)&&
    (!goal.destination||goal.destination===authorized.source.destination)&&goal.commercial.maxTotalPaise===null,422);
  const plan = decompose(normalized.value, (canonical) => fingerprint(canonical));
  const planned = planTasks(plan.tasks);
  ensure(planned.ok, 422);
  const store = await history(c, authorized);

  if (request.operation === "open")
    return { objectives: store.objectives.map(entry=>entry.objective), hard: normalized.value.hard, objective: goal, sourceStamp: authorized.sourceStamp, tasks: planned.tasks, omissions: plan.omissions, history: { objectives: store.objectives.map(({ objective: saved }) => ({ id: saved.id, revision: saved.revision, categories: saved.categories })), runs: store.runs.map(({ id, objectiveId, revision, result }) => ({ id, objectiveId, revision, state: result.state, termination: result.termination })) } };

  if (request.operation === "save") {
    requireWriter(c);
    ensure(request.request, 422);
    const revision = await store.saveObjective(request.request, goal, abort);
    return { objectiveId: goal.id, revision, sourceStamp: authorized.sourceStamp, saved: true };
  }

  const savedObjective = store.objectives.find((entry) => entry.objective.id === goal.id && entry.objective.revision === goal.revision);
  ensure(savedObjective, 404);
  ensure(savedObjective.current && fingerprint(goal)===fingerprint(savedObjective.objective),409);
  const previous=store.runs.filter(run=>run.objectiveId===goal.id&&run.objectiveRevision===goal.revision);
  if(request.operation==="view"){
    const entries=previous.slice(0,10);
    for(const entry of entries)await currentEvidence(c,goal,entry.result);
    return {objective:goal,sourceStamp:authorized.sourceStamp,history:entries.map(entry=>entry.result)};
  }
  if(request.operation!=="run"){
    const entry=previous.find(e=>e.id===request.runId);
    ensure(entry,404);
    if(request.operation!=="export"){
      requireWriter(c);
      ensure(!store.objectives.some(o=>o.objective.id===goal.id&&o.revision>goal.revision)&&entry===previous[0],409);
    }
    await currentEvidence(c,goal,entry.result);
    const action=await review(c,goal,entry.result,request.operation,request.selected,request.kind);
    ensure(!abort(),409);
    return {action,hard:normalized.value.hard};
  }

  ensure(fingerprint(savedObjective.objective) === fingerprint(goal) && !abort(), 409);
  ensure(!store.objectives.some(entry => entry.objective.id === goal.id && entry.revision > goal.revision), 409);
  ensure(request.runRequest, 422);
  requireWriter(c);
  const existing = store.lookupRun(request.runRequest, goal.id, goal.revision);
  if (existing) await currentEvidence(c,goal,existing);
  if (existing) return { result: existing, idempotent: true, sourceStamp: authorized.sourceStamp };
  const startedAtMs = Date.now();
  const stop = () => abort() || Date.now() - startedAtMs >= goal.budget.maxDurationMs;
  const executors = {
    ...intelligence(goal,authorized.pins,stop),
    "supplier.search": async (task: (typeof planned.tasks)[number], _deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[], cancelled: () => boolean) => {
      if (cancelled()) throw new Error("cancelled");
      return searchAuthorizedSuppliers(c, goal, task.input);
    },
    "supplier.evaluate": async (_task: (typeof planned.tasks)[number], deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[]) => ({ records: deps.filter((item) => item.kind === "supplier"), truncated: false }),
    "capability.search": async (task: (typeof planned.tasks)[number], _deps: readonly unknown[], cancelled: () => boolean) => {
      if (cancelled()) throw new Error("cancelled");
      const found = await searchAuthorizedSuppliers(c, goal, task.input,true);
      return { records: found.records.map((record) => {
        const attrs = record.attributes as Record<string, unknown>;
        const process = String(attrs.process ?? "Unknown published process");
        return finding(String(record.id), "capability", "Declared process: " + process, "DECLARED_UNVERIFIED", record.evidenceRefs as string[], { process, relations:attrs.relations, checks:attrs.checks, publicationRevision: attrs.publicationRevision, complete: attrs.complete });
      }), truncated: found.truncated };
    },
    "capacity.evaluate": async (_task: (typeof planned.tasks)[number], deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[]) => ({ records: deps.filter((item) => item.kind === "supplier").map(capacityFinding), truncated: false }),
    "coalition.discover": async (task: (typeof planned.tasks)[number], _deps: readonly unknown[], cancelled: () => boolean) => {
      if (cancelled()) throw new Error("cancelled");
      return discoverCoalitions(c, goal, task.input);
    },
    "evidence.gaps": async (_task: (typeof planned.tasks)[number], deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[]) => {
      const checks = [...new Map(deps.filter(item=>item.kind==="supplier"||item.kind==="capability").map(item=>[item.id,item])).values()].flatMap((item) => {
        const attrs = (item as typeof item & { attributes?: Record<string, unknown> }).attributes ?? {};
        const rows = Array.isArray(attrs.checks) ? attrs.checks as Array<Record<string, unknown>> : [];
        return rows.map((check) => ({ supplierRef: item.id, dimension: String(check.dimension), mandatory: check.mandatory === true, verdict: check.verdict === "PASS" || check.verdict === "FAIL" ? check.verdict : "UNKNOWN" as const, reason: String(check.reason), evidenceRef: item.evidenceRefs[0] ?? item.id }));
      });
      const gaps = analyzeEvidenceGaps({ objectiveId: goal.id, requiredFacts:normalized.value.unknowns.map(field=>({field,mandatory:true,known:false,sourceRef:"confirmed-inquiry:"+authorized.inquiryRevision})), candidateChecks: checks.slice(0,500), evidence: [], retrievalTruncated: checks.length>500, permittedCapabilities: goal.permittedCapabilities }, (canonical) => fingerprint(canonical));
      return { records: gaps.map((gap) => finding(gap.id, "evidence-gap", gap.field+" · "+gap.reason+(gap.affectedCandidates?" · "+gap.affectedCandidates.length+" unresolved supplier matches":" · review source before proceeding"), gap.severity.toUpperCase(), gap.evidenceRefs.map((ref) => fingerprint(ref)), { affectedCandidates:gap.affectedCandidates??[], field: gap.field, kind: gap.kind, nextCapability: gap.nextCapability, requiresApproval: gap.requiresApproval })), truncated: false };
    },
    "clarification.recommend": async (_task: (typeof planned.tasks)[number], deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[]) => ({ records: deps.filter((item) => item.kind === "evidence-gap" && ("attributes" in item) && (item.attributes as {nextCapability?:string})?.nextCapability==="clarification.recommend").slice(0, 20).map((item) => finding(item.id, "clarification", "Review whether a buyer-approved clarification is appropriate: " + item.title, "UNSENT_RECOMMENDATION", item.evidenceRefs, { sent: false })), truncated: false }),
    "finding.rank": async (_task: (typeof planned.tasks)[number], deps: readonly { id: string; kind: string; title: string; status: string; evidenceRefs: string[] }[]) => analyzeFindings(normalized.value,authorized.pins,deps),
  };
  const result = await executeDiscovery(goal, planned.tasks, {
    beforeCapability:background?.beforeCapability,
    hash: fingerprint,
    costs: {
      "simulation.run":{simulations:authorized.pins.cases.length},
      "alternative.evaluate":{simulations:2*(2+(goal.simulationRevision?authorized.pins.cases.length:0))},
      "negotiation.evaluate":{simulations:1}
    },
    runId: crypto.randomUUID(),
    startedAtMs,
    nowMs: () => Date.now(),
    cancelled: stop,
    authorize: (task, budget) => {
      const capability = getCapability(task.capability);
      const source = capability?.sources.find((candidate) => goal.permittedSources.includes(candidate));
      return evaluatePolicy({
        authorized: authorized.actorId === c.uid,
        tenantScoped: authorized.tenantId === c.org,
        capability: task.capability,
        source,
        permittedCapabilities: goal.permittedCapabilities,
        prohibitedCapabilities: goal.prohibitedCapabilities,
        permittedSources: goal.permittedSources,
        requiredApproval: goal.requiredApprovals.length > 0,
        approvalGranted: false,
        evidenceSufficient: true,
        budgetAvailable: budget.used.tasks < budget.limits.maxTasks,
        cancelled: stop(),
        sourceCurrent: !stop(),
        commercialWithinScope: normalized.value.hard.quantity === goal.quantity && normalized.value.hard.unit.toLowerCase() === goal.unit.toLowerCase(),
        dataAllowed: !!source && !!(executors as Record<string, unknown>)[task.capability],
      });
    },
    executors,
  });
  const latest = store.runs.filter((run) => run.objectiveId === goal.id && run.objectiveRevision === goal.revision).reduce((max, run) => Math.max(max, run.revision), 0);
  const capped=plan.omissions.some(x=>x.reason==="task-budget-exhausted");
  const persisted = { ...result, revision: latest + 1 };
  if(result.termination==="search-exhausted")persisted.termination=inspectRun(goal,result).coverage.termination;
  if(capped&&result.state==="completed"){persisted.termination="budget-exhausted";persisted.state="partial";}
  if(!planned.tasks.length&&plan.omissions.length){persisted.termination="policy-blocked";persisted.state="failed";}
  const current = await resolve(c, goal);
  ensure(current.sourceStamp === authorized.sourceStamp && !stop(), 409);
  if(!background)await store.appendRun(request.runRequest, goal.id, goal.revision, authorized.sourceStamp, persisted, stop);
  return { result: persisted, idempotent: false, sourceStamp: authorized.sourceStamp };
}
