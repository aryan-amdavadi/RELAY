import type { Intent } from "../intent/schemas";
import type { Key } from "../procurement/categories";
import { choices } from "../intent/clarification";
export function clarify(i: Intent) {
  type Level = "BLOCKING" | "IMPORTANT" | "OPTIONAL";
  const result: { field: Key; prompt: string; level: Level; options: string[] }[] = [];
  function ask(field: Key, prompt: string, level: Level = "IMPORTANT") {
    if (!i.deferred.includes(field) && !result.some((q) => q.field === field))
      result.push({ field, prompt, level, options: choices[field] ?? [] });
  }
  for (const q of i.questions.filter((q) => q.required)) ask(q.field, q.prompt, "BLOCKING");
  for (const q of i.ambiguities) ask(q.field, q.prompt);
  const f = i.fields,
    t = i.original;
  if (
    !i.corrections.destination &&
    (f.destination.facts.length > 1 || /split delivery|two cities/i.test(t))
  )
    ask("destination", "Which quantities go to each address?");
  if (!i.corrections.other && f.budget.value) {
    const extras = [
      !/\b(tax|gst)\b/i.test(t) && "tax",
      !/\b(freight|shipping)\b|delivery charges/i.test(t) && "shipping",
    ].filter(Boolean);
    if (extras.length)
      ask(
        "other",
        "Does your budget include " + extras.join(" and ") + "? Record each charge separately.",
      );
  }
  if (/if |subject to|unless/i.test(t) && !i.corrections.other)
    ask("other", "Which conditions must hold for this order?");
  if (/prefer|ideally/i.test(t) && !i.corrections.preferences)
    ask("preferences", "Which preference has priority?", "OPTIONAL");
  for (const q of i.questions) ask(q.field, q.prompt, "OPTIONAL");
  return result.slice(0, 3);
}
