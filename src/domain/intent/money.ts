import { amount, rupees } from "../requirements";
import { quantities } from "./quantities";
import { fact, surface } from "./evidence";
import type { Fact } from "./schemas";

const currencies = new Set(Intl.supportedValuesOf("currency").filter((code) => code !== "INR"));
function foreign(before: string, after: string) {
  const left = /\b([a-z]{3})\s*$/i.exec(before)?.[1];
  const right = /^\s*([a-z]{3})\b/i.exec(after)?.[1];
  return (
    [left, right].some((c) => c && currencies.has(c.toUpperCase())) ||
    /[^\P{Sc}₹]\s*$/u.test(before) ||
    /^\s*[^\P{Sc}₹]/u.test(after)
  );
}
const moneyPattern =
  /(?<![\w.,-])(?=\S)(?:(minimum|maximum|at least|at most|between|under|less than|below|exactly|around|about|approximately|up to|within|budget|बजट|બજેટ)\s*)?(?:(?:total spend|budget|total)\s*(?:of\s*)?)?(₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d+)?)(?:\s*(k|thousand|haza{1,2}r|la(?:kh|c)s?|crores?|हज़?ार|लाख|करोड़?|હજાર|લાખ|કરોડ)(?![a-z]))?(?:\s*(रुपये|રૂપિયા|rupees))?(?:\s*(maximum|minimum|ke andar|se upar nah[iy]n?|से अधिक नहीं|થી વધુ નહીં))?(?:\s*(each|per (?:box|unit|piece|pack|kg|shirt)))?(?:\s*(maximum|minimum))?/gi;

export function budgets(text: string, manual = false, extracted = quantities(text)) {
  const s = surface(text);
  const out: Fact[] = [];
  const counts = extracted.flatMap((q) => q.evidence);
  for (const m of s.matchAll(moneyPattern)) {
    const before = s.slice(0, m.index);
    const after = s.slice(m.index + m[0].length);
    const digit = m.index + m[0].indexOf(m[3]);
    if (counts.some((e) => e.start <= digit && digit < e.end) || foreign(before, after)) continue;
    if (
      /(?:USD|EUR|GBP|AED|\$|€|£)\s*$/i.test(before) ||
      /^\s*(?:USD|GBP|EUR|AED|dollars?|days?|din|weeks?|boxes|pieces|pcs|kg|sets|units|packs|pairs|shirts|dozen|brochures|gift|printed|custom|premium|t-shirts|corporate|packaging|गिफ्ट|ગિફ્ટ)\b/i.test(
        after,
      ) ||
      /^[\d.]([0-9])|^[a-z]/i.test(after) ||
      /^,\d/.test(after)
    )
      continue;
    if (
      !m[2] &&
      !m[5] &&
      /^\s*(?:[a-z]+s|gsm|[\u0900-\u0aff]+)\b/i.test(after) &&
      !/^\s*(?:rs|rupees)\b/i.test(after)
    )
      continue;
    const lower = out.at(-1)?.evidence[0];
    const range =
      lower && /^between/i.test(lower.text) && /^\s*and\s*$/i.test(s.slice(lower.end, m.index));
    if (
      !manual &&
      !m[2] &&
      !m[4] &&
      !m[5] &&
      !m[7] &&
      !range &&
      !/budget|बजट|બજેટ|spend/i.test(m[0]) &&
      !m[3].includes(",") &&
      !(/under|below|less than|up to|at most|around/i.test(m[1]) && +m[3] >= 1000)
    )
      continue;
    const parsed = amount.safeParse(m[3]);
    if (!parsed.success) continue;
    const scale = !m[4]
      ? 1
      : /crore|करोड|करोड़|કરોડ/i.test(m[4])
        ? 10000000
        : /lakh|lac|लाख|લાખ/i.test(m[4])
          ? 100000
          : 1000;
    const paise = parsed.data * scale;
    if (!Number.isSafeInteger(paise)) continue;
    const modifier = [m[1], m[6], m[8]].join(" ");
    const operator = /under|below|less than/i.test(modifier)
      ? "<"
      : /around|about|approx/i.test(modifier)
        ? "~"
        : /between|minimum|at least/i.test(modifier)
          ? ">="
          : /exactly/i.test(modifier)
            ? "="
            : /up to|within|maximum|at most|andar|upar|अधिक|વધુ/i.test(modifier) || range
              ? "<="
              : "stated";
    const per = m[7]?.toLowerCase() ?? "";
    const prefix = {
      "<": "Under ",
      "<=": "Up to ",
      ">=": "At least ",
      "=": "Exactly ",
      "~": "Around ",
      stated: "",
    }[operator];
    out.push(
      fact(text, m, "budget", prefix + rupees(paise) + (per ? " " + per : ""), {
        operator,
        unit: "INR",
        priority: operator === "~" ? "preferred" : operator === "stated" ? "unknown" : "mandatory",
        money: { paise, basis: per ? "per unit" : "total", per },
      }),
    );
  }
  return out;
}

export function deriveBase(budget: Fact, quantity?: Fact): Fact {
  const money = budget.money;
  const count = quantity?.count;
  if (!money || !quantity || !count || !money.per || quantity.operator !== "=") return budget;
  const per = money.per;
  const n = per === "per piece" && count.items ? count.items : count.amount;
  if (
    ![
      "each",
      "per unit",
      "per " + quantity.unit.replace(/es$|s$/, ""),
      "per " + quantity.unit.replace(/s$/, ""),
    ].includes(per) &&
    !(per === "per piece" && count.items) &&
    !(per === "per shirt" && quantity.unit === "pieces")
  )
    return budget;
  const scaled = Math.round(n * 1000);
  const product = BigInt(scaled) * BigInt(money.paise);
  const basePaise = Number(product / 1000n);
  if (product % 1000n || !Number.isSafeInteger(basePaise)) return budget;
  return {
    ...budget,
    money: { ...money, basePaise },
    explanation:
      n +
      " × " +
      rupees(money.paise) +
      " = " +
      rupees(basePaise) +
      " base amount. Tax, delivery and setup unverified.",
  };
}
