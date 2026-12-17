import type { Offer, Charge } from "./contracts";
export const digits: Record<string, number> = { INR: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 };
export function checked(n: bigint) {
  if (n < 0n || n > BigInt(Number.MAX_SAFE_INTEGER)) throw Error("INVALID_AMOUNT");
  return Number(n);
}
export function divide(n: bigint, d: bigint, round: Charge["rounding"]) {
  if (n < 0n || d <= 0n) throw Error("INVALID_AMOUNT");
  const rem = n % d;
  if (rem && !round) throw Error("ROUNDING_MISSING");
  return checked(n / d + (rem && (round === "UP" || (round === "HALF_UP" && rem * 2n >= d)) ? 1n : 0n));
}
export function display(amount: number | null, currency: string): string {
  if (amount === null) return "Unknown";
  if (amount < 0) return "−" + display(-amount, currency);
  const places = digits[currency];
  if (places === undefined) return amount + " " + currency + " minor units";
  const factor = 10n ** BigInt(places),
    n = BigInt(amount);
  return (
    (currency === "INR" ? "₹" : currency + " ") +
    (n / factor).toLocaleString("en-IN") +
    (places ? "." + (n % factor).toString().padStart(places, "0") : "")
  );
}
export type CostInput = Pick<
  Offer,
  | "terms"
  | "currency"
  | "destinations"
  | "quoteQuantity"
  | "buyerQuantity"
  | "now"
  | "unitMinor"
  | "baseMinor"
  | "statedTotalMinor"
  | "selected"
  | "requiredExtras"
>;
export function count(x: CostInput, basis: Charge["basis"]) {
  const q = x.quoteQuantity;
  if (q !== x.buyerQuantity) throw Error("QUANTITY_MISMATCH");
  if (basis === "PIECE") return q;
  if (basis === "DESTINATION") {
    if (!x.destinations.length) throw Error("DESTINATION_MISSING");
    return x.destinations.length;
  }
  if (basis === "BATCH" || basis === "PACK") {
    const size = basis === "PACK" ? x.terms.packSize : x.terms.batchSize;
    if (!size || q % size) throw Error("MULTIPLE_UNCLEAR");
    return q / size;
  }
  return 1;
}
export function extend(x: CostInput) {
  if (!(x.currency in digits)) throw Error("UNSUPPORTED_CURRENCY");
  const t = x.terms,
    q = x.quoteQuantity;
  if (t.minimum && q < t.minimum) throw Error("MINIMUM_ORDER");
  if (t.tierMode && !t.tiers.length) throw Error("AMBIGUOUS_TIERS");
  if (t.packSize && q % t.packSize) throw Error("MULTIPLE_UNCLEAR");
  const multiplier = count(x, t.basis);
  const rows: { quantity: number; unit: number; amount: number }[] = [];
  const add = (n: number, p: number) =>
    rows.push({ quantity: n, unit: p, amount: checked(BigInt(n) * BigInt(p)) });
  if (t.tiers.length) {
    if (!t.tierMode || t.basis !== "PIECE" || x.unitMinor !== null) throw Error("AMBIGUOUS_TIERS");
    let start = 1;
    for (const band of [...t.tiers].sort((a, b) => a.from - b.from)) {
      if (band.from !== start || (band.to !== null && band.to < band.from))
        throw Error("AMBIGUOUS_TIERS");
      const end = band.to ?? Infinity;
      if (q >= start && (t.tierMode === "GRADUATED" || q <= end)) {
        if (band.until && Date.parse(band.until) <= Date.parse(x.now)) throw Error("STALE_TIER");
        add(t.tierMode === "ALL" ? q : Math.min(q, end) - start + 1, band.amount);
      }
      start = end + 1;
    }
    if (start <= q) throw Error("AMBIGUOUS_TIERS");
  } else if (x.unitMinor !== null) add(multiplier, x.unitMinor);
  else if (x.baseMinor !== null) add(1, x.baseMinor);
  else throw Error("BASE_MISSING");
  const base = checked(rows.reduce((a, r) => a + BigInt(r.amount), 0n));
  if (x.baseMinor !== null && x.baseMinor !== base) throw Error("BASE_MISMATCH");
  return { base, rows };
}
