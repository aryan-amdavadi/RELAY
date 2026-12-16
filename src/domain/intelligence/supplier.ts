import { compile } from "../capabilities/compiler";
import { response } from "./contracts";
const patterns = [
  ["process", /[^.,;\n]*?\b(?:in.house|internally)\b/gi],
  ["outsourced", /[^.,;\n]*?\b(?:outsourced|subcontracted|third.party)\b/gi],
  ["conditions", /\b(?:when|provided|subject to|depending on|only if|unless)\b[^.;\n]*/gi],
  ["min", /\b(?:above|more than|over)\s+\d+\s+(?:units?|boxes|pieces)/gi],
  ["exclusions", /\b(?:no|without|cannot|except|not available)\b[^.;\n]*/gi],
  ["machinery", /\b(?:machine|equipment|press)\s*:[^.;\n]*/gi],
] as const;
export function supplierDraft(source: string, proposal?: unknown) {
  const draft = compile(source);
  const facts = [...draft.facts];
  for (const [field, re] of patterns)
    for (const m of source.matchAll(re)) {
      const start = m.index,
        end = start + m[0].length;
      facts.push({ field, start, end, text: m[0], value: m[0].trim() });
    }
  const suggestions = response("COMPILE_CAPABILITY").safeParse(proposal);
  const uncertainty = !!source.match(
    /around|approx|about|outsourc|subcontract|when|unless|depending|subject to|only if/i,
  );
  return {
    source,
    facts,
    claims: suggestions.success ? suggestions.data.claims : [],
    complete: !!draft.suggestion && !!draft.fields.min && !!draft.fields.lead,
    ambiguous: uncertainty,
    warnings: [
      "Self-declared only. Evidence, availability and technical limits require separate review.",
      ...(uncertainty
        ? ["Review estimates, dependencies and subcontracting. Do not promise output."]
        : []),
      ...(facts.some((f) => f.field === "min" && /above|more than|over/i.test(f.text))
        ? ["Exclusive minimum. Confirm the first accepted quantity before saving."]
        : []),
    ],
  };
}
