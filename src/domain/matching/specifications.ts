import { check, type Buyer, type Option, type Verdict } from "./contracts";
export function quantity(b: Buyer, o: Option) {
  const expected =
    b.quantity +
    (b.maximum ? "–" + b.maximum : "") +
    " " +
    b.unit +
    (b.packSize ? " × " + b.packSize : "");
  const observed =
    (o.minOperator === "GT" ? ">" : ">=") +
    (o.minimum ?? "?") +
    " to " +
    (o.maximum ?? "?") +
    " " +
    (o.unit ?? "?") +
    " · multiple " +
    (o.packMultiple ?? "?");
  const result = (v: Verdict, r: string, basis = "Order bounds") =>
    check("quantity", expected, observed, v, r, {
      operator: b.range ?? (b.maximum ? "unspecified range" : "="),
      basis,
      reference: "min / max / unit",
    });
  if (b.extra.some((e) => e.field === "order scope"))
    return result(
      "UNKNOWN",
      "RANGE_INTENT",
      "Confirm the amount for this product before applying order bounds",
    );
  const scale =
    b.unit === o.unit && !b.packSize
      ? 1
      : b.unit === "kg" && o.unit === "g"
        ? 1000
        : b.unit === "g" && o.unit === "kg"
          ? 0.001
          : b.unit === "dozens" && o.unit === "pieces"
            ? 12
            : b.unit === "packs" && o.unit === "pieces"
              ? b.packSize
              : null;
  if (!scale) return result("UNKNOWN", "UNIT_MISMATCH");
  const from = b.quantity * scale,
    to = (b.maximum ?? b.quantity) * scale;
  const basis = expected + " × " + scale + " → " + from + (to === from ? "" : "–" + to) + " " + o.unit;
  if (to > Number.MAX_SAFE_INTEGER || !Number.isFinite(to)) return result("UNKNOWN", "UNSAFE_CONVERSION");
  if (b.maximum && !b.range) return result("UNKNOWN", "RANGE_INTENT", basis);
  const lower = o.minimum ?? 0,
    upper = o.maximum ?? Infinity;
  if (lower > upper) return result("UNKNOWN", "CONTRADICTORY_LIMITS", basis);
  const any = b.range === "ANY" && b.maximum !== undefined;
  const below = (n: number) => (o.minOperator === "GT" ? n <= lower : n < lower);
  if (below(any ? to : from) || (any ? from : to) > upper) return result("FAIL", "OUTSIDE_BOUNDS", basis);
  const multiple = o.packMultiple;
  if (multiple) {
    const first = Math.ceil(Math.max(from, lower) / multiple) * multiple;
    if (
      any
        ? (below(first) ? first + multiple : first) > Math.min(to, upper)
        : from % multiple !== 0 || (to !== from && multiple > 1)
    )
      return result("FAIL", "BATCH_MISMATCH", basis);
  }
  if (o.maximum == null || o.minimum == null) return result("UNKNOWN", "MISSING_BOUND", basis);
  if (multiple == null) return result("UNKNOWN", "BATCH_UNKNOWN", basis);
  return result("PASS", "WITHIN_BOUNDS", basis);
}
export function material(b: Buyer, o: Option) {
  const s = o.materialSupport;
  return check(
    "material",
    b.material ?? "Unspecified",
    s ?? "Unknown",
    s === "YES" ? "PASS" : s === "NO" ? "FAIL" : "UNKNOWN",
    s === "YES" ? "MATERIAL_SUPPORTED" : s === "NO" ? "MATERIAL_EXCLUDED" : (s ?? "MATERIAL_UNKNOWN"),
    { reference: "materials / limits" },
  );
}
const factors: Record<string, number> = { cm: 10000, mm: 1000, in: 25400 };
export function dimensions(b: Buyer, o: Option) {
  const a = b.dimensions!,
    v = o.dimensions;
  const format = (m: typeof a) => m.values.join(" × ") + " " + m.unit + " ±" + (m.tolerance ?? 0);
  const result = (status: Verdict, reason: string) =>
    check("dimensions", format(a), v ? format(v) : "Unknown", status, reason, {
      basis: "Fixed orientation · 1 cm = 10 mm, 1 in = 25.4 mm",
    });
  if (
    !v ||
    a.values.length !== v.values.length ||
    !Object.hasOwn(factors, a.unit) ||
    !Object.hasOwn(factors, v.unit)
  )
    return result("UNKNOWN", "DIMENSIONS_INCOMPARABLE");
  const x = factors[a.unit],
    y = factors[v.unit];
  const delta = a.values.map((n, i) => Math.abs(n * x - v.values[i] * y));
  if (
    ![
      ...delta,
      ...a.values.map((n) => n * x),
      ...v.values.map((n) => n * y),
      (a.tolerance ?? 0) * x,
      (v.tolerance ?? 0) * y,
    ].every(Number.isSafeInteger)
  )
    return result("UNKNOWN", "PRECISION");
  const outer = (a.tolerance ?? 0) * x,
    inner = (v.tolerance ?? 0) * y;
  if (delta.some((n) => n > outer + inner)) return result("FAIL", "SIZE_CONFLICT");
  if (delta.some((n) => n + inner > outer)) return result("UNKNOWN", "TOLERANCE_OVERLAP");
  return result("PASS", "DIMENSIONS_FIT");
}
