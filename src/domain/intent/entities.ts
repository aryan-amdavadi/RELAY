import { categories, registry, type Key } from "../procurement/categories";
import { fact, surface } from "./evidence";
import type { Fact } from "./schemas";

const patterns: Partial<Record<Key, RegExp>> = {
  dimensions:
    /\b(?:A[0-6]|\d+(?:\.\d+)?(?:\s*[x×]\s*\d+(?:\.\d+)?){1,2}\s*(?:cm|mm|inches|inch|in)?|standard size)\b/gi,
  material:
    /\b(?:kraft(?: paper)?|paperboard|cardboard|cotton|polyester|recycled paper|plastic|best material|\d+ gsm)\b/gi,
  construction: /\b(?:rigid|folding|corrugated|magnetic closure|drawer style)\b/gi,
  method:
    /\b(?:screen printing|digital printing|offset|embroidery|UV printing|double-sided|foil printing)\b/gi,
  customization: /\b(?:customi[sz]ed|front logo|logo|monogram|embossed|branded)\b/gi,
  packaging: /\b(?:individual wrapping|shrink wrap|bulk packing|plastic packaging|gift wrapping)\b/gi,
  finishing: /\b(?:matte|glossy?|lamination|foil stamping|embossing|good finishing)\b/gi,
  color: /\b(?:red|blue|white|black|green|full colou?r|colou?r printing)\b/gi,
  quality: /premium|high quality|cheap|affordable|good quality/gi,
  preferences: /eco-friendly|urgent(?:ly)?|\basap\b|nearby|prefer(?:ably)? [^,.;]{1,65}/gi,
  other: /\b(?:must|require[ds]?|mandatory)\s+[^,;.]{2,100}/gi,
};
const cities =
  /\b(?:Ahmedabad|Surat|Mumbai|Vadodara|Pune|Bengaluru|Bangalore|Delhi|Jaipur|Chennai|Kolkata|Hyderabad|Rajkot|Gandhinagar|Indore|Noida|Goa|Lucknow|Nagpur|Kochi)\b|અમદાવાદ|સુરત|अहमदाबाद|सूरत/gi;
const names: Record<string, string> = {
  અમદાવાદ: "Ahmedabad",
  સુરત: "Surat",
  अहमदाबाद: "Ahmedabad",
  सूरत: "Surat",
};

export function entities(text: string) {
  const s = surface(text);
  const facts: Fact[] = [];
  for (const category of categories) {
    const match = registry[category].product.exec(s);
    if (match) {
      facts.push(
        fact(text, match, "product", match[0]),
        fact(text, match, "category", category, { method: "inferred" }),
      );
      break;
    }
  }
  for (const m of s.matchAll(cities)) {
    const excluded = /(?:except|not in|excluding)\s*$/i.test(s.slice(0, m.index));
    facts.push(
      fact(text, m, excluded ? "exclusions" : "destination", names[m[0]] ?? m[0], {
        priority: excluded ? "excluded" : "mandatory",
      }),
    );
  }
  for (const [key, re] of Object.entries(patterns)) {
    for (const m of s.matchAll(re)) {
      const prefix = s.slice(Math.max(0, m.index - 30), m.index);
      if (/(?:no|without|not|avoid)\s*$/i.test(prefix)) continue;
      const preferred =
        key === "preferences" || key === "quality" || /prefer(?:ably)?\s*$/i.test(prefix);
      facts.push(fact(text, m, key as Key, m[0], { priority: preferred ? "preferred" : "mandatory" }));
    }
  }
  for (const m of s.matchAll(
    /\b(?:no|without|avoid|exclude)\s+(?!printing|artwork)[^,.;]{1,65}|outside [a-z]+ is not acceptable|not \d+\b/gi,
  )) {
    facts.push(fact(text, m, "exclusions", m[0], { priority: "excluded" }));
  }
  const printing =
    /do not need printing|don['’]t need printing|(?:no|without|optional) printing|printing (?:is )?(?:not required|optional)|individual printing|distinct prints?|every box requires a printed name|har box pe alag naam print(?: karwana hai)?|हर बॉक्स पर अलग नाम|અલગ નામ|same (?:design|print)|identical printing|\bprinting\b|प्रिंटिंग|પ્રિન્ટિંગ/gi;
  for (const m of s.matchAll(printing)) {
    const excluded = /not|don|no |without/i.test(m[0]);
    const optional = /optional/i.test(m[0]);
    const value = excluded ? "Excluded" : optional ? "Optional" : "Required";
    facts.push(
      fact(text, m, "printing", value, {
        priority: excluded ? "excluded" : optional ? "optional" : "mandatory",
      }),
    );
    if (/individual|distinct|every box|alag|अलग|અલગ|same|identical/i.test(m[0])) {
      facts.push(fact(text, m, "personalization", /same|identical/i.test(m[0]) ? "No" : "Yes"));
    }
  }
  for (const m of s.matchAll(/no artwork|artwork (?:is )?(?:not )?ready|print-ready artwork/gi)) {
    facts.push(fact(text, m, "artwork", /no|not/i.test(m[0]) ? "No" : "Yes"));
  }
  return facts;
}
