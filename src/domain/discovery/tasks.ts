import { z } from "zod";
import type { Objective } from "./contracts";
import { engine, task, type Task } from "./contracts";
import { validateCapabilityInput } from "./registry";

export type Hash = (canonical: string) => string;
export type TaskSpec = {
  objective: Objective;
  capability: string;
  input: unknown;
  dependencies?: string[];
  priority: number;
  reason: string;
  evidenceRequirements?: string[];
};

function stable(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
    return "{" + entries.map(([key, item]) => JSON.stringify(key) + ":" + stable(item)).join(",") + "}";
  }
  throw new Error("Task input is not canonical JSON data");
}

export function buildTask(spec: TaskSpec, hash: Hash): Task {
  const parsed = validateCapabilityInput(spec.capability, spec.input);
  if (!parsed.ok) throw new Error(parsed.reason);
  const dependencies = [...new Set(spec.dependencies ?? [])].sort();
  if (dependencies.length !== (spec.dependencies ?? []).length) throw new Error("Duplicate dependency");
  const seed = stable([
    engine,
    spec.objective.id,
    spec.capability,
    parsed.definition.version,
    parsed.input,
    dependencies,
  ]);
  const id = hash(seed);
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Task identity provider returned an invalid digest");
  const value = task.parse({
    id,
    objectiveId: spec.objective.id,
    capability: parsed.definition.id,
    capabilityVersion: parsed.definition.version,
    input: parsed.input,
    dependencies,
    priority: spec.priority,
    reason: spec.reason,
    estimatedSteps: parsed.definition.cost.steps,
    requiredPermissions: parsed.definition.permissions,
    evidenceRequirements: spec.evidenceRequirements ?? [...parsed.definition.evidence],
    state: dependencies.length ? "planned" : "ready",
    attempts: 0,
    outputReferences: [],
    error: null,
  });
  return value;
}

export function canonicalTaskInput(raw: unknown): string {
  return stable(z.unknown().parse(raw));
}
