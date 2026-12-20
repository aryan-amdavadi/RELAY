import { z } from "zod";

export const engine = "discovery-1";
export const schemaVersion = 1;

export const categories = [
  "supplier",
  "capability",
  "coalition",
  "capacity",
  "alternative",
  "commercial",
  "risk",
  "evidence-gap",
  "feasibility",
  "comprehensive",
] as const;
export const category = z.enum(categories);
export type Category = z.infer<typeof category>;

export const sources = [
  "authorized-suppliers",
  "published-capabilities",
  "inquiry",
  "offers",
  "coalitions",
  "fulfillment-plans",
  "simulations",
  "alternatives",
  "negotiations",
] as const;
export const source = z.enum(sources);
export type Source = z.infer<typeof source>;

export const capabilities = [
  "supplier.search",
  "supplier.evaluate",
  "capability.search",
  "capacity.evaluate",
  "coalition.discover",
  "offer.evaluate",
  "evidence.gaps",
  "simulation.run",
  "alternative.evaluate",
  "negotiation.evaluate",
  "finding.rank",
  "clarification.recommend",
] as const;
export const capabilityId = z.enum(capabilities);
export type CapabilityId = z.infer<typeof capabilityId>;

const label = z.string().trim().min(1).max(120);
const unique = <T extends z.ZodType>(item: T, max: number) =>
  z.array(item).max(max).refine((items) => new Set(items).size === items.length, "Values must be unique");

export const budget = z
  .strictObject({
    maxTasks: z.int().min(1).max(100).default(32),
    maxSteps: z.int().min(1).max(256).default(64),
    maxCandidates: z.int().min(1).max(500).default(100),
    maxSearchDepth: z.int().min(1).max(12).default(4),
    maxGraphNodes: z.int().min(1).max(256).default(64),
    maxSimulations: z.int().min(0).max(12).default(0),
    maxAlternativeEvaluations: z.int().min(0).max(32).default(0),
    maxNegotiationEvaluations: z.int().min(0).max(32).default(0),
    maxDurationMs: z.int().min(100).max(30_000).default(10_000),
  })
  .default({
    maxTasks: 32,
    maxSteps: 64,
    maxCandidates: 100,
    maxSearchDepth: 4,
    maxGraphNodes: 64,
    maxSimulations: 0,
    maxAlternativeEvaluations: 0,
    maxNegotiationEvaluations: 0,
    maxDurationMs: 10_000,
  });

export const objective = z
  .strictObject({
    schema: z.literal(schemaVersion).default(schemaVersion),
    engine: z.literal(engine).default(engine),
    id: z.uuid(),
    revision: z.int().min(1).max(1_000_000),
    inquiryId: z.uuid(),
    offerId: z.uuid().optional(),
    offerRevision: z.int().min(1).optional(),
    fulfillmentPlanId: z.uuid().optional(),
    fulfillmentPlanRevision: z.int().min(1).optional(),
    simulationId: z.uuid().optional(),
    simulationRevision: z.int().min(1).optional(),
    alternativeId: z.uuid().optional(),
    alternativeRevision: z.int().min(1).optional(),
    negotiationId: z.uuid().optional(),
    negotiationRevision: z.int().min(1).optional(),
    categories: unique(category, 10).min(1),
    requiredCapabilities: unique(label, 20).default([]),
    quantity: z.int().min(1).max(1_000_000),
    unit: label,
    deliveryBy: z.iso.date().nullable().default(null),
    destination: label.nullable().default(null),
    materials: unique(label, 20).default([]),
    manufacturing: unique(label, 20).default([]),
    certifications: unique(label, 20).default([]),
    commercial: z
      .strictObject({
        maxTotalPaise: z.int().min(0).max(Number.MAX_SAFE_INTEGER).nullable().default(null),
        priceOperator: z.enum(["LT", "LTE"]).nullable().default(null),
        prohibitedChanges: unique(label, 20).default([]),
      })
      .default({ maxTotalPaise: null, priceOperator: null, prohibitedChanges: [] }),
    permittedSources: unique(source, sources.length).min(1),
    permittedCapabilities: unique(capabilityId, capabilities.length).min(1),
    prohibitedCapabilities: unique(capabilityId, capabilities.length).default([]),
    minEvidenceFreshnessDays: z.int().min(0).max(3650).default(365),
    requiredApprovals: unique(z.enum(["buyer-review", "manager-review"]), 2).default([]),
    ranking: z
      .strictObject({
        cost: z.int().min(0).max(100).default(30),
        delivery: z.int().min(0).max(100).default(30),
        evidence: z.int().min(0).max(100).default(20),
        risk: z.int().min(0).max(100).default(20),
      })
      .default({ cost: 30, delivery: 30, evidence: 20, risk: 20 }),
    budget: budget,
    seed: z.int().min(0).max(4_294_967_295).optional(),
  })
  .refine((x) => x.categories.length === 1 || x.categories.includes("comprehensive"), {
    message: "Multiple discovery categories require the comprehensive objective",
    path: ["categories"],
  })
  .refine(
    (x) =>
      !x.prohibitedCapabilities.some((capability) => x.permittedCapabilities.includes(capability)),
    { message: "A capability cannot be both permitted and prohibited", path: ["prohibitedCapabilities"] },
  )
  .refine((x) => (x.commercial.maxTotalPaise === null) === (x.commercial.priceOperator === null), {
    message: "Commercial price limit and operator must be provided together",
    path: ["commercial"],
  })
  .refine(
    (x) =>
      [
        [x.offerId, x.offerRevision],
        [x.fulfillmentPlanId, x.fulfillmentPlanRevision],
        [x.simulationId, x.simulationRevision],
        [x.alternativeId, x.alternativeRevision],
        [x.negotiationId, x.negotiationRevision],
      ].every(([id, revision]) => Boolean(id) === Boolean(revision)),
    { message: "Every pinned source requires an explicit revision", path: ["offerRevision"] },
  );
export type Objective = z.infer<typeof objective>;

export const taskState = z.enum([
  "planned",
  "ready",
  "running",
  "completed",
  "failed",
  "blocked",
  "skipped-policy",
  "cancelled",
  "budget-exhausted",
]);
export type TaskState = z.infer<typeof taskState>;

export const runState = z.enum(["planned", "running", "completed", "partial", "failed", "cancelled"]);
export const termination = z.enum([
  "objective-satisfied",
  "search-exhausted",
  "no-useful-tasks",
  "insufficient-evidence",
  "policy-blocked",
  "budget-exhausted",
  "cancelled",
  "source-stale",
  "partial-failure",
  "execution-failure",
]);

export const task = z.strictObject({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  objectiveId: z.uuid(),
  capability: capabilityId,
  capabilityVersion: z.literal(1),
  input: z.record(z.string(), z.unknown()),
  dependencies: unique(z.string().regex(/^[a-f0-9]{64}$/), 100),
  priority: z.int().min(0).max(100),
  reason: z.string().trim().min(1).max(240),
  estimatedSteps: z.int().min(1).max(256),
  requiredPermissions: unique(label, 12),
  evidenceRequirements: unique(label, 12),
  state: taskState,
  attempts: z.int().min(0).max(1),
  outputReferences: unique(label, 100),
  error: z.enum(["invalid-input", "policy", "budget", "stale-source", "cancelled", "capability"]).nullable(),
});
export type Task = z.infer<typeof task>;

export const result = z.strictObject({
  schema: z.literal(schemaVersion),
  engine: z.literal(engine),
  objectiveId: z.uuid(),
  runId: z.uuid(),
  revision: z.int().min(1),
  state: runState,
  termination: termination.nullable(),
  tasks: z.array(task).max(100),
  truncated: z.boolean().optional(),
  decisions: z.array(z.strictObject({taskId:z.string(), reason:z.string(), outcome:z.string()})).max(100).optional(),
  revisions: z.array(z.strictObject({revision:z.int(), reason:z.string(), addedTaskIds:z.array(z.string()), evidenceRefs:z.array(z.string())})).max(8).optional(),
  completedTasks: z.int().min(0).max(100),
  findings: z.array(z.record(z.string(), z.unknown())).max(500),
  evidence: z.array(z.record(z.string(), z.unknown())).max(1000),
  budgetUsed: z.strictObject({
    steps: z.int().min(0).max(256),
    candidates: z.int().min(0).max(500),
    graphNodes: z.int().min(0).max(256),
    simulations: z.int().min(0).max(12),
    alternatives: z.int().min(0).max(32),
    negotiations: z.int().min(0).max(32),
  }),
});
export type Result = z.infer<typeof result>;
