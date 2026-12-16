import type { Key } from "../procurement/categories";
import type { Fact } from "./schemas";

// JS regex indices and String.slice both use UTF-16 code units. Only substitute
// single code units on the matching surface. Display normalization is separate.
export function surface(text: string) {
  return text
    .replace(/[०-९૦-૯]/g, (c) => String(c.charCodeAt(0) - (c >= "૦" ? 0xae6 : 0x966)))
    .replace(/\s/g, " ")
    .replace(/[–—]/g, "-");
}

export function fact(
  text: string,
  match: RegExpExecArray,
  field: Key,
  value: string,
  extra: Partial<Fact> = {},
): Fact {
  const start = match.index;
  const end = start + match[0].length;
  return {
    field,
    value,
    method: "explicit",
    priority: "mandatory",
    operator: "is",
    unit: "",
    evidence: [{ start, end, text: text.slice(start, end) }],
    ...extra,
  };
}

export function languages(s: string) {
  return [
    ...(/[a-z]/i.test(s) ? ["English"] : []),
    ...(/\b(mujhe|chahiye|karne|andar|din|alag|karwana|mein|hazaar|hazar|chahiye|upar)\b/i.test(s)
      ? ["Hinglish"]
      : []),
    ...(/[\u0900-\u097f]/.test(s) ? ["Hindi"] : []),
    ...(/[\u0a80-\u0aff]/.test(s) ? ["Gujarati"] : []),
  ];
}

export function privacy(text: string) {
  const rules = {
    Email: /[\w.+-]{1,64}@[\w.-]{1,90}\.[a-z]{2,}/i,
    Phone: /(?:\+?91[ -]?)?[6-9](?:[ -]?\d){9}\b/,
    Address:
      /\b(?:flat|house|apartment|plot|block|door)\s*(?:no\.?)?\s*[\d#]|[0-9]+ [\w ]{1,45}(?:road|street|lane)\b/i,
    "Recipient list": /(?:recipients?|names?|attendees|guest list)\s*[:\-]/i,
    "Payment details": /\b(?:upi|ifsc|cvv|card number|account no)\b|(?:\d[ -]?){13,19}/i,
  };
  return Object.entries(rules)
    .filter(([, re]) => re.test(surface(text)))
    .map(([name]) => name);
}
