import { fact, surface } from "./evidence";
import type { Fact } from "./schemas";

const aliases: Record<string, RegExp> = {
  boxes: /box|बॉक्स|डिब्बे|બોક્સ/,
  sets: /set/,
  pairs: /pair/,
  packs: /pack$/,
  dozens: /dozen/,
  kg: /^k/,
  g: /^g(ram)?$/,
  litres: /^l/,
  metres: /^m(etre|eter)?$/,
  units: /^unit/,
};

export function quantities(text: string) {
  const s = surface(text);
  const result: Fact[] = [];
  const pattern =
    /(?<![\w.,₹-])(?:(minimum|at least|at most|maximum|exactly|between|min)\s+)?(\d[\d,]*(?:\.\d+)?)(?:\s*(?:-|to|and)\s*(\d+(?:\.\d+)?))?\s+(?:(?:customi[sz]ed|custom|premium|gift|eco-friendly|corporate|printed|packaging|kraft|paper|red|black|white|blue|गिफ्ट|ગિફ્ટ)\s+){0,6}(box(?:es)?|pieces?|pcs?|units?|sets?|pairs?|packs?|kilograms?|kg|grams?|g|litres?|liters?|l|metres?|meters?|m|dozens?|(?:t[- ]?)?shirts?|brochures?|gifts?|flyers?|pens?|posters?|mugs?|banners?|bottles?|cartons?|बॉक्स|डिब्बे|નંગ|બોક્સ|पीस)(?![a-z])(?: of (\d+))?/gi;
  for (const m of s.matchAll(pattern)) {
    if (/(?:\bnot|₹|\bINR|\bRs\.?)\s*$/i.test(s.slice(0, m.index))) continue;
    const token = m[4].toLowerCase().replace(/s$/, "");
    const unit = Object.entries(aliases).find(([, re]) => re.test(token))?.[0] ?? "pieces";
    const amount = Number(m[2].replaceAll(",", ""));
    const packSize = m[5] ? Number(m[5]) : undefined;
    const measured = ["kg", "g", "litres", "metres"].includes(unit);
    if (
      !/^(\d+|\d{1,2}(,\d{2})*,\d{3})(\.\d{1,3})?$/.test(m[2]) ||
      !(amount > 0) ||
      (!measured && !Number.isSafeInteger(amount)) ||
      amount > 1e9 ||
      (packSize !== undefined &&
        (unit !== "packs" || packSize < 1 || !Number.isSafeInteger(packSize * amount)))
    )
      continue;
    if (m[3] && (!(+m[3] > 0) || +m[3] > 1e9 || (!measured && !Number.isInteger(+m[3])))) continue;
    const items = unit === "dozens" ? 12 * amount : packSize ? packSize * amount : undefined;
    const operator = m[3] || /min|least/i.test(m[1]) ? ">=" : /most|max/i.test(m[1]) ? "<=" : "=";
    const value =
      (operator === ">=" ? "At least " : operator === "<=" ? "At most " : "") +
      amount +
      " " +
      unit +
      (packSize ? " of " + packSize : "");
    result.push(
      fact(text, m, "quantity", value, {
        unit,
        operator,
        count: {
          amount,
          packSize,
          items,
          normalized: items ?? (unit === "kg" ? Math.round(amount * 1000) : amount),
          normalizedUnit: items ? "pieces" : unit === "kg" ? "g" : unit,
        },
        explanation: items
          ? amount + " × " + (packSize ?? 12) + " = " + items + " pieces"
          : unit === "kg"
            ? Math.round(amount * 1000) + " g"
            : undefined,
      }),
    );
    if (m[3]) {
      const n = +m[3];
      result.push(
        fact(text, m, "quantity", "At most " + n + " " + unit, {
          operator: "<=",
          unit,
          count: {
            amount: n,
            normalized: unit === "kg" ? Math.round(n * 1000) : n,
            normalizedUnit: unit === "kg" ? "g" : unit,
          },
        }),
      );
    }
  }
  return result;
}
