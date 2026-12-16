import { labels, registry, type Category, type Key } from "../procurement/categories";
import type { Intent, Question } from "./schemas";

export const choices: Partial<Record<Key, string[]>> = {
  printing: ["Required", "Optional", "Excluded"],
  artwork: ["Yes", "No"],
  personalization: ["Yes", "No"],
  category: Object.keys(registry),
  finishing: ["Matte", "Gloss", "Foil", "Embossing"],
};
const prompts: Partial<Record<Key, string>> = {
  printing: "Is printing required?",
  personalization: "Does each item need a different print?",
  artwork: "Is print-ready artwork available?",
  quantity: "How many items or units?",
  destination: "Where should the order arrive?",
  deadline: "What is the latest acceptable arrival date?",
  budget: "What budget should apply in INR?",
  quality: "Which material, finish or reference sample defines quality?",
  customization: "What should be customized?",
  finishing: "Which finishes would you prefer?",
};

export function assess(fields: Intent["fields"], conflicts: Intent["conflicts"], deferred: Key[]) {
  const category = (fields.category.value || "Generic procurement") as Category;
  const rules = registry[category];
  const printing =
    fields.printing.value === "Required" || (category === "Event printing" && !fields.printing.value);
  const required: Key[] = [
    "product",
    "category",
    "quantity",
    "destination",
    "deadline",
    "budget",
    ...rules.required,
  ];
  if (printing) required.push("artwork");
  if (printing && category === "Custom gift boxes") required.push("personalization");
  const applicable = [
    ...new Set<Key>([
      ...required,
      ...rules.optional.filter((k) => printing || !["personalization", "method"].includes(k)),
      ...(printing ? ["method" as const] : []),
      ...Object.values(fields)
        .filter((f) => f.value)
        .map((f) => f.id),
    ]),
  ];
  const ambiguities: Intent["ambiguities"] = [];
  function ask(field: Key, prompt: string) {
    if (!ambiguities.some((q) => q.field === field)) ambiguities.push({ field, prompt });
  }
  for (const f of Object.values(fields)) {
    const dateProblem = f.facts.find((x) => x.unit === "calendar date" && x.explanation);
    if (dateProblem) ask(f.id, dateProblem.explanation!);
    if (f.method.startsWith("user")) continue;
    if (/cheap|affordable/i.test(f.value)) {
      if (!fields.budget.value) ask("budget", "What maximum total budget is affordable?");
      continue;
    }
    if (/premium|high quality|good quality/i.test(f.value)) ask(f.id, prompts.quality!);
    if (
      /standard size|best material|good finishing|customi[sz]ed|nearby/i.test(f.value) ||
      rules.ambiguity.test(f.value)
    )
      ask(f.id, prompts[f.id] ?? "Specify " + labels[f.id].toLowerCase() + ".");
    if (/urgent|asap/i.test(f.value) && !fields.deadline.value) ask("deadline", prompts.deadline!);
  }
  if (fields.quantity.facts.some((q) => !rules.units.includes(q.unit)))
    ask("quantity", "Check the unit for this product category.");
  if (fields.budget.facts.some((f) => f.operator === "stated"))
    ask("budget", "Is this a strict limit, inclusive cap or estimate?");
  const missing = required.filter((k) => !fields[k].value);
  const blocking = conflicts.filter((c) => c.severity === "blocking");
  const urgent = [...new Set(blocking.flatMap((c) => c.fields))];
  const core = required.slice(0, 6);
  const order = [
    ...new Set([
      ...urgent,
      ...missing.filter((k) => core.includes(k)),
      ...ambiguities.filter((q) => core.includes(q.field)).map((q) => q.field),
      ...missing,
      ...ambiguities.map((q) => q.field),
      ...conflicts.filter((c) => c.severity === "potential").flatMap((c) => c.fields),
      ...applicable.filter((k) => !fields[k].value),
    ]),
  ];
  const questions = order
    .filter((k) => !deferred.includes(k))
    .slice(0, 3)
    .map((field): Question => {
      const options = choices[field] ?? [];
      const kind =
        field === "finishing"
          ? "multiple"
          : options.length === 2
            ? "yes/no"
            : options.length
              ? "single"
              : field === "budget"
                ? "currency"
                : field === "quantity"
                  ? "numeric"
                  : ["deadline", "event", "dispatch", "approval", "production"].includes(field)
                    ? "date"
                    : "text";
      return {
        field,
        kind,
        choices: options,
        required: required.includes(field) || urgent.includes(field),
        prompt:
          blocking.find((c) => c.fields.includes(field))?.resolution ??
          ambiguities.find((q) => q.field === field)?.prompt ??
          rules.questions[field] ??
          prompts[field] ??
          "Specify " + labels[field].toLowerCase() + ".",
      };
    });
  const captured = applicable.filter((k) => fields[k].value).length;
  const ready =
    !blocking.length &&
    !missing.length &&
    !ambiguities.some(
      (q) => required.includes(q.field) || fields[q.field].facts.some((f) => f.unit === "calendar date"),
    );
  return { questions, ambiguities, applicable, captured, missing, ready };
}
