import type { CostInput } from "./money";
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
export function calculate(x: CostInput) {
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
  let advance = 0n,
    exposure = 0n,
    noFloor = false,
    advanceUnknown = false,
    exposureUnknown = false;
  const deferred: string[] = [];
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
    const normalized = c.key
      .trim()
      .toLowerCase()
      .replace(/[ _-]+/g, " ");
    const key = ["freight", "shipping", "delivery"].includes(normalized) ? "freight" : normalized;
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
    if (c.condition) reasons.add("CONDITION_OPEN");
    if (d === "NOT_APPLICABLE" && (c.required || x.requiredExtras.includes(key)))
      throw Error("INCLUSION_CONFLICT");
    if (["ADVANCE", "REFUNDABLE", "CASHBACK", "PENALTY"].includes(d)) {
      if (a === null || a !== b || c.condition) {
        deferred.push(c.key);
        if (d === "ADVANCE") advanceUnknown = true;
        if (d === "REFUNDABLE") exposureUnknown = true;
        reasons.add("CONDITION_OPEN");
      } else {
        units = count(x, c.basis);
        const value = BigInt(a) * BigInt(units);
        if (d === "ADVANCE") advance += value;
        if (d === "REFUNDABLE") exposure += value;
        detail += " " + d + " " + checked(value) + " · separate from price";
      }
    } else if (d === "DISCOUNT") {
      units = count(x, c.basis);
      if (c.condition || a === null || b === null || a !== b) {
        noFloor = true;
        missing.push(c.key);
        effect = "PENDING";
        reasons.add("DISCOUNT_UNCERTAIN");
      } else {
        const delta = BigInt(a) * BigInt(units);
        lo -= delta;
        if (hi !== null) hi -= delta;
        low = high = -checked(delta);
        reasons.add("DISCOUNT_APPLIED");
      }
    } else if (["INCLUDED", "WAIVED", "NOT_APPLICABLE"].includes(d)) {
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
      low = c.condition ? null : multiply(a);
      high = multiply(b);
      lo += BigInt(low ?? 0);
      hi = hi === null || high === null ? null : hi + BigInt(high);
      if (low === null && high !== null) reasons.add("CONDITION_OPEN");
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
  const lower = noFloor ? null : checked(lo),
    upper = hi === null ? null : checked(hi);
  if (upper !== null && advance > BigInt(upper)) throw Error("ADVANCE_EXCEEDS_TOTAL");
  const cash = {
    advance: advanceUnknown ? null : checked(advance),
    refundable: exposureUnknown ? null : checked(exposure),
    balance: !advanceUnknown && lower !== null && lower === upper ? checked(lo - advance) : null,
    deferred,
  };
  const stated = x.statedTotalMinor;
  if (stated !== null) {
    if ((lower !== null && stated < lower) || (upper !== null && stated > upper))
      reasons.add("TOTAL_MISMATCH");
    else if (lower !== null && lower === upper) reasons.add("RECONCILED");
  }
  return {
    cash,
    base,
    trace,
    missing,
    stated,
    lower,
    upper,
    reasons: [...reasons],
    effective:
      lower !== null && lower === upper
        ? { roundedMinor: divide(lo, BigInt(x.buyerQuantity), "HALF_UP"), quantity: x.buyerQuantity }
        : null,
  };
}
