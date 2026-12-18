import { checked, divide } from "../pricing/money";
import { minor } from "../pricing/contracts";
import type { Commercial } from "./normalize";
export function exposure(x: Commercial, days: number | null = null, rateBps?: number) {
  const { d, input, terms } = x;
  const low = d.lower ?? null,
    high = d.upper ?? null,
    total = low !== null && low === high ? low : null;
  const advance = terms.deposit,
    refundable = d.cost?.cash.refundable ?? null;
  const add = (a: number | null, b: number | null) =>
    a == null || b == null ? null : checked(BigInt(a) + BigInt(b));
  let present = null;
  if (days !== null && rateBps !== undefined && advance !== null && total !== null) {
    const denom = 3650000n;
    present = checked(
      BigInt(advance) +
        BigInt(
          divide(
            BigInt(total - advance) * denom,
            denom + BigInt(minor.max(365).parse(days)) * BigInt(minor.max(10000).parse(rateBps)),
            "HALF_UP",
          ),
        ),
    );
  }
  return {
    base: d.cost?.base ?? null,
    trace: d.cost?.trace ?? [],
    low,
    high,
    total,
    unit: total === null ? null : divide(BigInt(total), BigInt(input.quoteQuantity), "HALF_UP"),
    advance,
    refundable,
    before: add(advance, refundable),
    exposure: add(high, refundable),
    days,
    present,
    rateBps: rateBps ?? null,
  };
}
export function difference(a: ReturnType<typeof exposure>, b: ReturnType<typeof exposure>) {
  return {
    saving: a.total === null || b.total === null ? null : a.total - b.total,
    unitSaving: a.unit === null || b.unit === null ? null : a.unit - b.unit,
    breakEvenExtra: a.low === null || b.high === null ? null : a.low - b.high,
  };
}
