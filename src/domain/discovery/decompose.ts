import type { NormalizedObjective } from "./normalize";
import type { Category, CapabilityId, Task } from "./contracts";
import { buildTask, type Hash } from "./tasks";
import { getCapability } from "./registry";

export type Omission = { capability: CapabilityId; reason: "not-permitted" | "source-not-permitted" | "missing-source-pin" | "engine-budget-zero" | "missing-dependency" | "task-budget-exhausted" };
export type Decomposition = { tasks: Task[]; omissions: Omission[]; categories: Category[] };

const comprehensive: Category[] = [
  "supplier",
  "capability",
  "capacity",
  "coalition",
  "commercial",
  "risk",
  "alternative",
  "evidence-gap",
  "feasibility",
];

const work: Record<Category, CapabilityId[]> = {
  supplier: ["supplier.search", "supplier.evaluate", "evidence.gaps"],
  capability: ["capability.search", "evidence.gaps"],
  coalition: ["supplier.search", "capability.search", "coalition.discover", "evidence.gaps"],
  capacity: ["supplier.search", "capacity.evaluate", "evidence.gaps"],
  alternative: ["alternative.evaluate", "evidence.gaps"],
  commercial: ["offer.evaluate", "negotiation.evaluate", "evidence.gaps"],
  risk: ["supplier.search", "capacity.evaluate", "simulation.run", "evidence.gaps"],
  "evidence-gap": ["supplier.search", "evidence.gaps", "clarification.recommend"],
  feasibility: ["supplier.search", "supplier.evaluate", "capability.search", "offer.evaluate", "evidence.gaps"],
  comprehensive: [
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
    "clarification.recommend",
  ],
};

const reasons: Record<CapabilityId, string> = {
  "supplier.search": "Find approved suppliers for the buyer's confirmed quantity and delivery scope.",
  "supplier.evaluate": "Evaluate retrieved suppliers against mandatory requirements and current evidence.",
  "capability.search": "Check whether published manufacturing capabilities support the requested processes and materials.",
  "capacity.evaluate": "Classify declared capacity and freshness without inferring current availability.",
  "coalition.discover": "Evaluate whether multiple approved suppliers could hypothetically cover the required scope.",
  "offer.evaluate": "Review authorized delivered quotation evidence for scope, cost and unresolved obligations.",
  "evidence.gaps": "Find material missing, stale or contradictory facts before claiming feasibility.",
  "simulation.run": "Evaluate bounded disruption exposure for the explicitly pinned fulfillment plan.",
  "alternative.evaluate": "Compare the explicitly pinned Alternative Finder report within the current objective scope.",
  "negotiation.evaluate": "Review the explicitly pinned private negotiation record without proposing or sending terms.",
  "finding.rank": "Deduplicate and rank findings using the buyer's declared preferences.",
  "clarification.recommend": "Suggest an unsent clarification for unresolved evidence gaps.",
};

function requestedWork(categories: Category[]): CapabilityId[] {
  return [...new Set(categories.flatMap((category) => work[category]))];
}

export function decompose(goal: NormalizedObjective, hash: Hash): Decomposition {
  const requestedCategories = goal.objective.categories.includes("comprehensive")
    ? comprehensive
    : goal.objective.categories;
  const requested = requestedWork(requestedCategories);
  if(requestedCategories.includes("capacity")&&goal.objective.permittedCapabilities.includes("coalition.discover")&&
      goal.objective.permittedSources.includes("coalitions")&&!requested.includes("capability.search"))requested.push("capability.search");
  const tasks: Task[] = [];
  const omissions: Omission[] = [];
  const ids = new Map<CapabilityId, string>();
  const add = (capability: CapabilityId, dependencies: CapabilityId[] = []) => {
    if (tasks.length >= goal.objective.budget.maxTasks) {
      omissions.push({ capability, reason: "task-budget-exhausted" });
      return;
    }
    const definition = getCapability(capability)!;
    if (!goal.objective.permittedCapabilities.includes(capability)) {
      omissions.push({ capability, reason: "not-permitted" });
      return;
    }
    if (!definition.sources.some((source) => goal.objective.permittedSources.includes(source))) {
      omissions.push({ capability, reason: "source-not-permitted" });
      return;
    }
    const grants=goal.objective.permittedSources;
    if ((["supplier.search","capability.search","coalition.discover"].includes(capability)&&!grants.includes("authorized-suppliers"))||
        (capability==="coalition.discover"&&(!grants.includes("coalitions")||!grants.includes("published-capabilities")))||
        (capability==="alternative.evaluate"&&!grants.includes("alternatives")&&!!goal.objective.fulfillmentPlanId)) {
      omissions.push({capability,reason:"source-not-permitted"});return;
    }
    if(["supplier.evaluate","capacity.evaluate","clarification.recommend","coalition.discover"].includes(capability)&&dependencies.some(d=>!ids.has(d))){
      omissions.push({capability,reason:"missing-dependency"});return;
    }
    const pin =
      capability === "offer.evaluate" ? [goal.objective.offerId,goal.objective.offerRevision] :
      capability === "simulation.run"
        ? [goal.objective.fulfillmentPlanId, goal.objective.fulfillmentPlanRevision]
        : capability === "alternative.evaluate"
          ? [goal.objective.fulfillmentPlanId, goal.objective.fulfillmentPlanRevision]
          : capability === "negotiation.evaluate"
            ? [goal.objective.negotiationId, goal.objective.negotiationRevision]
            : null;
    if (pin && (!pin[0] || !pin[1])) {
      omissions.push({ capability, reason: "missing-source-pin" });
      return;
    }
    if (capability === "simulation.run" && goal.objective.budget.maxSimulations === 0) {
      omissions.push({ capability, reason: "engine-budget-zero" });
      return;
    }
    if (capability === "alternative.evaluate" && goal.objective.budget.maxAlternativeEvaluations === 0) {
      omissions.push({ capability, reason: "engine-budget-zero" });
      return;
    }
    if (capability === "negotiation.evaluate" && goal.objective.budget.maxNegotiationEvaluations === 0) {
      omissions.push({ capability, reason: "engine-budget-zero" });
      return;
    }
    const refs = dependencies.map((dependency) => ids.get(dependency)).filter((id): id is string => !!id);
    const common = { inquiryId: goal.objective.inquiryId, inquiryRevision: goal.source.revision };
    let input: unknown;
    if (["supplier.search", "capability.search", "coalition.discover"].includes(capability)) {
      input = { ...common, limit: Math.min(goal.objective.budget.maxCandidates, definition.cost.candidates) };
    } else if (["supplier.evaluate", "capacity.evaluate", "finding.rank", "clarification.recommend"].includes(capability)) {
      input = { ...common, references: [] };
    } else if (["offer.evaluate", "evidence.gaps"].includes(capability)) {
      input = { ...common, scope: capability === "offer.evaluate" ? "offer" : "inquiry" };
    } else {
      const [sourceId, sourceRevision] = pin!;
      input = {
        ...common,
        sourceId,
        sourceRevision,
        caseLimit: Math.max(1, Math.min(12, goal.objective.budget.maxSimulations)),
      };
    }
    const task = buildTask(
      {
        objective: goal.objective,
        capability,
        input,
        dependencies: refs,
        priority: capability === "evidence.gaps" ? 80 : 60,
        reason: reasons[capability],
      },
      hash,
    );
    if (tasks.some((x) => x.id === task.id)) return;
    tasks.push(task);
    ids.set(capability, task.id);
  };

  const dependency: Partial<Record<CapabilityId, CapabilityId[]>> = {
    "supplier.evaluate": ["supplier.search"],
    "capacity.evaluate": ["supplier.search"],
    "coalition.discover": ["supplier.search", "capability.search"],
    "evidence.gaps": requested.filter((capability) => !["evidence.gaps", "clarification.recommend"].includes(capability)),
    "clarification.recommend": ["evidence.gaps"],
    "finding.rank": ["evidence.gaps"],
  };
  // Collect prerequisites before analyzing their outputs, even for comprehensive goals.
  const ordered = [...requested.filter(x => x !== "evidence.gaps" && x !== "clarification.recommend"),
    ...requested.filter(x => x === "evidence.gaps" || x === "clarification.recommend")];
  for (const capability of ordered) add(capability, dependency[capability] ?? []);
  if (requested.length && goal.objective.permittedCapabilities.includes("finding.rank")) add("finding.rank", [...ids.keys()]);
  return { tasks, omissions, categories: requestedCategories };
}
