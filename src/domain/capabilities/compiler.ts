import { z } from "zod";
import { surface } from "../intent/evidence";
import { materials, taxonomy } from "./taxonomy";
export const description = z
  .string()
  .max(4000)
  .refine((t) => !!t.trim());
export function compile(raw: string) {
  const source = description.parse(raw),
    text = surface(source);
  const facts: { field: string; start: number; end: number; text: string; value: string }[] = [];
  const fields: Record<string, string> = {};
  function add(field: string, m: RegExpMatchArray, value = m[0]) {
    const start = m.index!,
      end = start + m[0].length;
    const denied =
      /\b(no|not|without|cannot|except|unsupported)\b[^.;,\n]{0,48}$/i.test(
        text.slice(Math.max(0, start - 60), start),
      ) || /^\s+(?:is |are )?(?:unavailable|unsupported|not supported)/i.test(text.slice(end));
    if (denied) field = "exclusions";
    facts.push({ field, start, end, text: source.slice(start, end), value });
    fields[field] = fields[field] ? fields[field] + ", " + value : value;
    return !denied;
  }
  const processes: string[] = [];
  for (const t of taxonomy) {
    const m = text.match(new RegExp("\\b(?:" + [t.name, ...t.aliases].join("|") + ")\\b", "i"));
    if (
      m &&
      add(
        t.category === "Finishing" || t.category === "Printing" ? "customization" : "products",
        m,
        t.name,
      )
    )
      processes.push(t.id);
  }
  for (const material of materials) {
    const m = text.match(new RegExp("\\b" + material + "\\b", "i"));
    if (m) add("materials", m, material);
  }
  for (const [key, rx] of [
    ["min", /\b(?:minimum order(?: is| of)?|MOQ)\s*:?\s*(\d+)\s*(boxes|pieces|sets|kg)?/i],
    ["max", /\b(?:maximum order(?: is| of)?|up to)\s*:?\s*(\d+)\s*(boxes|pieces|sets|kg)?/i],
    [
      "capacity",
      /\b(?:around |about )?\d+ (?:boxes|pieces|sets|kg) (?:per|each) (?:working )?(?:day|week|hour)\b/i,
    ],
    ["regions", /\b(?:serve|deliver to|serving)\s+([a-z ]{2,45})/i],
    ["lead", /\b\d+ (?:working )?(?:days|weeks)\b/i],
    ["customization", /\bindividual name printing\b/i],
  ] as const) {
    const m = text.match(rx);
    if (m && add(key, m, m[1] ?? m[0]) && m[2]) fields.unit = m[2].toLowerCase();
  }
  const suggestion = taxonomy.find((t) => t.id === processes[0]);
  return { source, facts, fields, suggestion, processes };
}
export interface DraftProvider {
  suggest(source: string): Promise<unknown>;
}
export async function validatedDraft(provider: DraftProvider, raw: string) {
  const draft = compile(raw);
  const proposed = await provider.suggest(draft.source);
  if (JSON.stringify(proposed) !== JSON.stringify(draft))
    throw Error("Review ungrounded suggestions separately");
  return draft;
}
