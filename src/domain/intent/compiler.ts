import { keys, labels, type Key } from "../procurement/categories";
import { assess, choices } from "./clarification";
import { conflicts } from "./conflicts";
import { dates } from "./dates";
import { entities } from "./entities";
import { languages, privacy, surface } from "./evidence";
import { budgets, deriveBase } from "./money";
import { quantities } from "./quantities";
import { inputSchema, intentSchema, type Fact, type Input, type Intent } from "./schemas";

function correction(key: Key, value: string, now: string, prior: boolean): Fact[] {
  const allowed = choices[key];
  if (
    !value.trim() ||
    value.length > 300 ||
    (allowed && key !== "finishing" && !allowed.includes(value))
  )
    throw Error("Choose a valid " + labels[key].toLowerCase() + " (up to 300 characters).");
  const priority =
    key === "exclusions" || value === "Excluded"
      ? "excluded"
      : value === "Optional"
        ? "optional"
        : key === "preferences"
          ? "preferred"
          : "mandatory";
  const manual: Fact = {
    field: key,
    value,
    priority,
    method: "user-provided",
    evidence: [],
    unit: "",
    operator: "is",
  };
  let parsed = [manual];
  if (key === "quantity") parsed = quantities(value);
  if (key === "budget") parsed = budgets(value, true);
  if (["deadline", "dispatch", "production", "approval", "event"].includes(key))
    parsed = dates(value, now).map((f) => ({ ...f, field: key }));
  if (!parsed.length || parsed.some((f) => f.unit === "calendar date" && f.explanation))
    throw Error("Check " + labels[key] + ". Use a positive amount, supported unit or future ISO date.");
  return parsed.map((f) => ({ ...f, evidence: [], method: prior ? "user-corrected" : "user-provided" }));
}

export function compile(
  input: Input,
  corrections: Intent["corrections"] = {},
  deferred: Key[] = [],
): Intent {
  const { text, now, id } = inputSchema.parse(input);
  const normalized = surface(text).trim().replace(/\s+/g, " ");
  const counts = quantities(text);
  const extracted = [...entities(text), ...counts, ...budgets(text, false, counts), ...dates(text, now)];
  if (extracted.length > 100) throw Error("Too many details. Analyze one order at a time.");
  const fields = {} as Intent["fields"];
  for (const key of keys) {
    const matches = extracted.filter((f) => f.field === key);
    const raw = corrections[key];
    const facts = raw === undefined ? matches : correction(key, raw, now, !!matches.length);
    const value = [...new Set(facts.map((f) => f.value))].join(" · ");
    fields[key] = {
      id: key,
      value,
      original: matches.flatMap((f) => f.evidence.map((e) => e.text)).join(" · "),
      method: facts[0]?.method ?? "unknown",
      verification: value ? "unreviewed" : "unknown",
      needsConfirmation: true,
      facts,
    };
  }
  const qty = fields.quantity.facts;
  fields.budget.facts = fields.budget.facts.map((f) =>
    deriveBase(f, qty.length === 1 ? qty[0] : undefined),
  );
  const all = Object.values(fields).flatMap((f) => f.facts);
  if (all.length > 120) throw Error("Too many details. Split this requirement.");
  const issues = conflicts(all);
  if (fields.budget.facts.some((f) => f.money?.per))
    issues.push({
      severity: "information",
      fields: ["budget"],
      evidence: fields.budget.facts.flatMap((f) => f.evidence),
      reason: "Per-unit pricing excludes unverified charges from the calculation.",
      resolution: "Check tax, setup and shipping separately.",
    });
  const assessment = assess(fields, issues, deferred);
  for (const issue of assessment.ambiguities) fields[issue.field].verification = "needs clarification";
  for (const issue of issues)
    if (issue.severity !== "information")
      for (const key of issue.fields) fields[key].verification = "conflicting";
  const constraints = all.map((f, i) => ({ ...f, id: f.field + "-" + i, confirmed: false }));
  return intentSchema.parse({
    id,
    revision: 1,
    original: text,
    normalized,
    languages: languages(text),
    created: now,
    updated: now,
    fields,
    corrections,
    deferred,
    confirmed: false,
    constraints,
    ...assessment,
    conflicts: issues,
    privacy: privacy([text, ...Object.values(corrections)].join("\n")),
  });
}
