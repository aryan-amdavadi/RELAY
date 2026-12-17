import type { Offer } from "./contracts";
import { checked, count, divide, extend } from "./money";
export type Step = {
  key: string;
  basis: string;
  effect: string;
  units: number;
  low: number | null;
  high: number | null;
  source: string;
  detail: string;
};
export function calculate(x: Offer) {
  const { base, rows } = extend(x);
  const trace: Step[] = rows.map((r, i) => ({
    key: "Product " + (i + 1),
    basis: x.terms.basis,
    effect: "BASE",
    units: r.quantity,
    low: r.amount,
    high: r.amount,
    source: x.terms.tiers.length ? "terms.tiers" : "quote.base / unitPrice",
    detail: r.quantity + " × " + r.unit,
  }));
  const seen = new Set<string>(),
    reasons = new Set<string>(),
    missing: string[] = [];
  let lo = BigInt(base),
    hi: bigint | null = lo;
  const charges = x.terms.extras.slice();
  if (!x.terms.remainderIncluded)
    charges.push({
      key: "remaining mandatory charges",
      amount: null,
      disposition: "UNRESOLVED",
      basis: "ORDER",
      required: true,
      rateBps: null,
      rounding: null,
      taxBase: null,
      wording: "",
      condition: "",
    });
  for (const [i, c] of charges.entries()) {
    const key = c.key
      .trim()
      .toLowerCase()
      .replace(/[ _-]+/g, " ");
    if (seen.has(key)) throw Error("DUPLICATE_CHARGE");
    seen.add(key);
    const d = c.disposition;
    const rate = c.rateBps;
    let units = 1,
      amount = c.amount,
      detail = c.condition;
    if (rate !== null) {
      if (c.amount !== null || c.basis !== "ORDER") throw Error("RATE_CONFLICT");
      if (!c.taxBase) {
        reasons.add("TAX_BASIS_MISSING");
        amount = null;
      } else {
        const bases = c.taxBase === "PRODUCT" ? [base] : rows.map((r) => r.amount);
        const round = (n: number) => divide(BigInt(n) * BigInt(rate), 10000n, c.rounding);
        amount = checked(bases.reduce((s, n) => s + BigInt(round(n)), 0n));
        detail +=
          " " +
          bases.join(" + ") +
          " at " +
          rate +
          " bp · " +
          c.taxBase +
          " · " +
          (c.rounding ?? "exact");
        reasons.add(c.taxBase === "PRODUCT" ? "ROUND_ONCE" : "ROUND_LINES");
      }
    }
    const [a, b] = Array.isArray(amount) ? amount : [amount, amount];
    if (a !== null && b !== null && a > b) throw Error("INVALID_RANGE");
    let effect: string = d,
      low: number | null = 0,
      high: number | null = 0;
    if (["INCLUDED", "WAIVED", "NOT_APPLICABLE"].includes(d)) {
      reasons.add(
        d === "INCLUDED" ? "ALREADY_INCLUDED" : d === "WAIVED" ? "EXPLICIT_WAIVER" : "NOT_APPLICABLE",
      );
      if (d === "INCLUDED" && a !== null && BigInt(a) * BigInt(count(x, c.basis)) > BigInt(base))
        throw Error("INCLUSION_CONFLICT");
    } else if (
      d === "OPTIONAL" &&
      !x.selected.includes(c.key) &&
      !c.required &&
      !x.requiredExtras.includes(key)
    ) {
      reasons.add("OPTION_EXCLUDED");
    } else {
      if (!["EXTRA", "OPTIONAL", "UNRESOLVED"].includes(d)) throw Error("UNSUPPORTED_ADJUSTMENT");
      units = count(x, c.basis);
      const unresolved =
        d === "UNRESOLVED" || (d === "OPTIONAL" && (c.required || x.requiredExtras.includes(key)));
      const multiply = (value: number | null) =>
        value === null || unresolved ? null : checked(BigInt(value) * BigInt(units));
      low = multiply(a);
      high = multiply(b);
      lo += BigInt(low ?? 0);
      hi = hi === null || high === null ? null : hi + BigInt(high);
      if (high === null) {
        missing.push(c.key);
        reasons.add("UNPRICED_MANDATORY");
        effect = "OPEN";
      }
    }
    trace.push({
      key: c.key,
      basis: c.basis,
      effect,
      units,
      low,
      high,
      source: "terms.extras[" + i + "]",
      detail,
    });
  }
  const lower = checked(lo),
    upper = hi === null ? null : checked(hi);
  const stated = x.statedTotalMinor;
  if (stated !== null) {
    if (stated < lower || (upper !== null && stated > upper)) reasons.add("TOTAL_MISMATCH");
    else if (lower === upper) reasons.add("RECONCILED");
  }
  return {
    base,
    trace,
    missing,
    stated,
    lower,
    upper,
    reasons: [...reasons],
    effective:
      lower === upper
        ? { roundedMinor: divide(lo, BigInt(x.buyerQuantity), "HALF_UP"), quantity: x.buyerQuantity }
        : null,
  };
}
