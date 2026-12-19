import type { Objective, Result, Task } from "./contracts";
import { engine, result } from "./contracts";
import { budgetSnapshot, createBudgetLedger, reserveTask, type BudgetLedger } from "./budget";
import type { PolicyDecision } from "./policy";
import { canExecute } from "./policy";
import { planTasks } from "./planner";
import { getCapability, validateCapabilityOutput } from "./registry";

export type Finding = { id: string; kind: string; title: string; status: string; evidenceRefs: string[] };
export type Executor = (task: Task, dependencies: readonly Finding[], cancelled: () => boolean) => Promise<unknown>;
export type ExecuteOptions = {
  runId: string;
  startedAtMs: number;
  nowMs: () => number;
  cancelled: () => boolean;
  authorize: (task: Task, budget: BudgetLedger) => PolicyDecision;
  executors: Partial<Record<Task["capability"], Executor>>;
};
export class InvalidDiscoveryPlan extends Error {}

export async function executeDiscovery(objective: Objective, rawTasks: unknown, options: ExecuteOptions): Promise<Result> {
  const plan = planTasks(rawTasks);
  if (!plan.ok) throw new InvalidDiscoveryPlan("Discovery plan is invalid");
  let ledger = createBudgetLedger(objective, options.startedAtMs);
  let tasks = plan.tasks.map((item) => ({ ...item }));
  const findings: Finding[] = [];
  const outputs = new Map<string, Finding[]>();
  const failed = new Set<string>();
  let terminal: Result["termination"] = null;
  let policyBlocked = false;

  for (const item of tasks) {
    if (terminal) break;
    if (options.cancelled()) {
      item.state = "cancelled";
      item.error = "cancelled";
      terminal = "cancelled";
      break;
    }
    if (item.dependencies.some((dependency) => failed.has(dependency))) {
      item.state = "blocked";
      item.error = "capability";
      failed.add(item.id);
      continue;
    }
    const capability = getCapability(item.capability);
    const gate = options.authorize(item, ledger);
    if (!canExecute(gate)) {
      item.state = gate.outcome === "budget-exhausted" ? "budget-exhausted" : "skipped-policy";
      item.error = gate.outcome === "budget-exhausted" ? "budget" : "policy";
      failed.add(item.id);
      if (gate.outcome === "budget-exhausted") {
        terminal = "budget-exhausted";
        break;
      }
      policyBlocked = true;
      continue;
    }
    if (!capability) {
      item.state = "skipped-policy";
      item.error = "policy";
      failed.add(item.id);
      policyBlocked = true;
      continue;
    }
    const reservation = reserveTask(ledger, capability.cost, options.nowMs());
    if (!reservation.ok) {
      item.state = "budget-exhausted";
      item.error = "budget";
      failed.add(item.id);
      terminal = "budget-exhausted";
      break;
    }
    ledger = reservation.ledger;
    item.state = "running";
    item.attempts = 1;
    try {
      if (options.cancelled()) throw new Error("cancelled");
      const dependencies = item.dependencies.flatMap((id) => outputs.get(id) ?? []);
      const rawOutput = await options.executors[item.capability]?.(item, dependencies, options.cancelled);
      if (rawOutput === undefined) throw new Error("capability unavailable");
      const validated = validateCapabilityOutput(item.capability, rawOutput);
      if (!validated.ok) throw new Error("invalid capability output");
      const records = validated.output.records as Finding[];
      const bounded = records.slice(0, Math.max(0, 500 - findings.length));
      findings.push(...bounded);
      outputs.set(item.id, bounded);
      item.state = "completed";
      item.outputReferences = [item.id];
    } catch (error) {
      const cancelled = options.cancelled() || (error instanceof Error && error.message === "cancelled");
      item.state = cancelled ? "cancelled" : "failed";
      item.error = cancelled ? "cancelled" : "capability";
      failed.add(item.id);
      terminal = cancelled ? "cancelled" : "partial-failure";
    }
    tasks = tasks.map((task) =>
      task.id === item.id ? item : task,
    );
  }

  if (!terminal) {
    if (policyBlocked) terminal = "policy-blocked";
    else if (tasks.some((item) => item.state === "failed" || item.state === "blocked")) terminal = "partial-failure";
    else if (tasks.length && tasks.every((item) => item.state === "completed")) terminal = "search-exhausted";
    else terminal = "no-useful-tasks";
  }
  if (terminal) {
    const pending = new Set(tasks.filter((item) => item.state === "planned" || item.state === "ready").map((item) => item.id));
    for (const item of tasks) {
      if (!pending.has(item.id)) continue;
      if (terminal === "cancelled") {
        item.state = "cancelled";
        item.error = "cancelled";
      } else if (terminal === "budget-exhausted") {
        item.state = "budget-exhausted";
        item.error = "budget";
      } else if (item.dependencies.some((id) => failed.has(id))) {
        item.state = "blocked";
        item.error = "capability";
      }
    }
  }
  const completedTasks = tasks.filter((item) => item.state === "completed").length;
  const state: Result["state"] =
    terminal === "cancelled" ? "cancelled" :
      completedTasks === tasks.length ? "completed" :
        completedTasks > 0 ? "partial" : "failed";
  return result.parse({
    schema: 1,
    engine,
    objectiveId: objective.id,
    runId: options.runId,
    revision: 1,
    state,
    termination: terminal,
    tasks,
    completedTasks,
    findings,
    evidence: [],
    budgetUsed: budgetSnapshot(ledger),
  });
}
