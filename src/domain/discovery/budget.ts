import { z } from "zod";
import type { Objective } from "./contracts";
import type { ResourceCost } from "./registry";

const costSchema = z.strictObject({
  steps: z.int().min(0).max(256),
  candidates: z.int().min(0).max(500),
  graphNodes: z.int().min(0).max(256),
  simulations: z.int().min(0).max(12),
  alternatives: z.int().min(0).max(32),
  negotiations: z.int().min(0).max(32),
});
const usedSchema = costSchema.extend({ tasks: z.int().min(0).max(100) });

export type BudgetLedger = {
  limits: Objective["budget"];
  startedAtMs: number;
  used: z.infer<typeof usedSchema>;
};
export type BudgetDenial = "invalid-cost" | "duration-exhausted" | "task-limit" | "step-limit" | "candidate-limit" | "graph-limit" | "simulation-limit" | "alternative-limit" | "negotiation-limit";
export type Reservation = { ok: true; ledger: BudgetLedger } | { ok: false; reason: BudgetDenial };

export function createBudgetLedger(objective: Objective, startedAtMs: number): BudgetLedger {
  if (!Number.isSafeInteger(startedAtMs) || startedAtMs < 0) throw new Error("Invalid budget start instant");
  return {
    limits: objective.budget,
    startedAtMs,
    used: { tasks: 0, steps: 0, candidates: 0, graphNodes: 0, simulations: 0, alternatives: 0, negotiations: 0 },
  };
}

function denial(ledger: BudgetLedger, cost: ResourceCost, nowMs: number): BudgetDenial | null {
  if (!Number.isSafeInteger(nowMs) || nowMs < ledger.startedAtMs) return "duration-exhausted";
  if (nowMs - ledger.startedAtMs >= ledger.limits.maxDurationMs) return "duration-exhausted";
  if (ledger.used.tasks + 1 > ledger.limits.maxTasks) return "task-limit";
  if (ledger.used.steps + cost.steps > ledger.limits.maxSteps) return "step-limit";
  if (ledger.used.candidates + cost.candidates > ledger.limits.maxCandidates) return "candidate-limit";
  if (ledger.used.graphNodes + cost.graphNodes > ledger.limits.maxGraphNodes) return "graph-limit";
  if (ledger.used.simulations + cost.simulations > ledger.limits.maxSimulations) return "simulation-limit";
  if (ledger.used.alternatives + cost.alternatives > ledger.limits.maxAlternativeEvaluations) return "alternative-limit";
  if (ledger.used.negotiations + cost.negotiations > ledger.limits.maxNegotiationEvaluations) return "negotiation-limit";
  return null;
}

/** Reserve all parent and nested-engine resources atomically. */
export function reserveTask(ledger: BudgetLedger, rawCost: unknown, nowMs: number): Reservation {
  const parsed = costSchema.safeParse(rawCost);
  if (!parsed.success) return { ok: false, reason: "invalid-cost" };
  const cost = parsed.data;
  const reason = denial(ledger, cost, nowMs);
  if (reason) return { ok: false, reason };
  const used = usedSchema.parse({
    tasks: ledger.used.tasks + 1,
    steps: ledger.used.steps + cost.steps,
    candidates: ledger.used.candidates + cost.candidates,
    graphNodes: ledger.used.graphNodes + cost.graphNodes,
    simulations: ledger.used.simulations + cost.simulations,
    alternatives: ledger.used.alternatives + cost.alternatives,
    negotiations: ledger.used.negotiations + cost.negotiations,
  });
  return { ok: true, ledger: { ...ledger, used } };
}

export function budgetSnapshot(ledger: BudgetLedger) {
  return {
    steps: ledger.used.steps,
    candidates: ledger.used.candidates,
    graphNodes: ledger.used.graphNodes,
    simulations: ledger.used.simulations,
    alternatives: ledger.used.alternatives,
    negotiations: ledger.used.negotiations,
  };
}
