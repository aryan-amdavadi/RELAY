import type { Analysis } from "./negotiate";
import { display } from "../pricing/money";
export function draft(report: Analysis, selected: string[], approved?: string) {
  const { currency, quantity } = report.baseline.terms;
  const rows = selected.map((k) => report.rows.find((a) => a.key === k));
  if (
    !rows.length ||
    rows.length > 3 ||
    new Set(selected).size !== rows.length ||
    rows.some((r) => !r) ||
    (rows.length > 1 && !selected.every((k) => report.packages.set.includes(k)))
  )
    throw Error("Select one proposal or equivalent packages");
  const lines = [
    "UNSENT · Discussion only. No acceptance or commitment.",
    "Please confirm the full delivered cost for the quoted " +
      quantity +
      " units, including freight, taxes, tooling, packaging, payment schedule, validity, available capacity and delivery dates.",
  ];
  if (rows.length > 1) lines.push("Please consider these mutually exclusive options separately.");
  for (const [i, r] of rows.entries()) {
    if (!r) throw Error("Unavailable");
    if (
      r.status !== "FEASIBLE" &&
      !(approved === r.key && r.status === "APPROVAL" && !r.missing.length)
    ) {
      if (r.change.quantity && !r.fail.length && !r.plan.approval && !r.plan.unmatched)
        lines.push(
          "Could you clarify available capacity and volume discounts for " +
            r.change.quantity +
            " units? This is a question only and does not change our requested quantity.",
        );
      lines.push(
        "Please clarify all outstanding conditions and provide supporting quality and inspection evidence before any terms are proposed.",
      );
      continue;
    }
    const c = r.change,
      asks: string[] = [];
    if (c.unit !== undefined) asks.push("unit price " + display(c.unit, currency));
    if (c.quantity !== undefined) asks.push("a volume discount for " + c.quantity + " units");
    if (c.deposit !== undefined) asks.push("advance " + display(c.deposit, currency));
    if (c.days !== undefined) asks.push("balance payable " + c.days + " days after delivery");
    if (c.shift)
      asks.push("delivery " + Math.abs(c.shift) + " days " + (c.shift > 0 ? "later" : "earlier"));
    if (c.freight) asks.push("freight included");
    if (c.tooling) asks.push("tooling included");
    if (c.packaging) asks.push("packaging included");
    if (c.inspection) asks.push("inspection evidence");
    if (c.warranty) asks.push(c.warranty + " days of warranty");
    lines.push(
      "Option " +
        (i + 1) +
        " · Could you confirm whether these terms are available together? " +
        asks.join(", ") +
        ".",
    );
    if (r.plan.steps.length)
      lines.push(
        "Any adjustment would be considered only in exchange for the complete package, subject to review.",
      );
  }
  return lines.join("\n");
}
