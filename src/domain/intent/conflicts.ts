import type { Conflict, Fact } from "./schemas";
import { daysBetween } from "./dates";

export function conflicts(facts: Fact[]) {
  const result: Conflict[] = [];
  function report(
    a: Fact,
    b: Fact,
    reason: string,
    resolution: string,
    severity: Conflict["severity"] = "blocking",
  ) {
    result.push({
      severity,
      fields: [...new Set([a.field, b.field])],
      evidence: [...a.evidence, ...b.evidence],
      reason,
      resolution,
    });
  }
  const candidates = facts.filter((f) =>
    [
      "budget",
      "quantity",
      "deadline",
      "production",
      "printing",
      "personalization",
      "destination",
    ].includes(f.field),
  );
  for (const [index, a] of candidates.entries())
    for (const b of candidates.slice(index + 1)) {
      if (a.priority === "preferred" || b.priority === "preferred") continue;
      if (a.field !== b.field) {
        const prod = [a, b].find((x) => x.field === "production");
        const due = [a, b].find((x) => x.field === "deadline");
        if (prod?.date && due?.date && prod.date > due.date && due.operator !== ">=")
          report(
            prod,
            due,
            "Production falls after the delivery deadline.",
            "Revise production or arrival.",
            prod.operator === ">" ? "blocking" : "potential",
          );
        if (
          [a, b].some((f) => f.field === "printing" && f.value === "Excluded") &&
          [a, b].some((f) => f.field === "personalization" && f.value === "Yes")
        )
          report(
            a,
            b,
            "Individual printing contradicts the printing exclusion.",
            "Choose a printing policy and personalization.",
          );
        continue;
      }
      if (a.value === b.value) continue;
      if (["printing", "destination", "personalization"].includes(a.field)) {
        report(a, b, "Different " + a.field + " requirements.", "Choose one value for this order.");
        continue;
      }
      if (a.money && b.money && (a.money.basis !== b.money.basis || a.money.per !== b.money.per)) {
        const unit = a.money.per ? a : b;
        const total = unit === a ? b : a;
        if (
          unit.money?.basePaise &&
          total.money?.basis === "total" &&
          total.operator === ">=" &&
          ["<", "<=", "="].includes(unit.operator) &&
          unit.money.basePaise <= total.money.paise
        )
          report(
            unit,
            total,
            "The unit price may not cover the minimum spend.",
            "Check taxes and setup before comparing totals.",
            "potential",
          );
        continue;
      }
      if (
        a.count &&
        b.count &&
        a.count.normalizedUnit !== b.count.normalizedUnit &&
        ![a.unit, b.unit].every((u) => ["pieces", "units", "boxes"].includes(u))
      ) {
        report(a, b, "Different quantity units.", "Confirm the purchasing unit.", "potential");
        continue;
      }
      function bounds(f: Fact) {
        const n =
          f.money?.paise ?? f.count?.normalized ?? (f.date ? daysBetween("1970-01-01", f.date) : NaN);
        switch (f.operator) {
          case "=":
            return [n, n];
          case ">=":
            return [n, Infinity];
          case ">":
            return [n + 1, Infinity];
          case "<":
            return [-Infinity, n - 1];
          case "<=":
            return [-Infinity, n];
          default:
            return [NaN, NaN];
        }
      }
      const [lo, hi] = bounds(a),
        [min, max] = bounds(b);
      if (lo > max || min > hi)
        report(
          a,
          b,
          "Incompatible " + a.field + " limits.",
          "Enter one compatible " + a.field + " expression.",
        );
      else if (a.money && (a.operator === "stated" || b.operator === "stated"))
        report(a, b, "Multiple stated prices.", "Specify a single limit or range.", "potential");
    }
  return result;
}
