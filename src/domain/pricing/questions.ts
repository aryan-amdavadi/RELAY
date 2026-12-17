import type { Preview } from "../scout/disclosure";
import type { Issue } from "./analyze";
export function questions(issues: Issue[], visible: Preview) {
  const asked = new Map<string, { prompt: string; code: string; source: string; money: boolean }>();
  const f = visible.fields;
  for (const issue of issues) {
    if (
      [
        "CEILING_REQUIRED",
        "CURRENCY_MISMATCH",
        "TECHNICAL_CONFLICT",
        "ARRIVAL_LATE",
        "REGION_CONFLICT",
        "AVAILABILITY_CONFLICT",
      ].includes(issue.code)
    )
      continue;
    const fee = issue.code === "UNPRICED_MANDATORY";
    const key = issue.term.toLowerCase();
    const freight = fee && ["freight", "shipping", "delivery"].includes(key);
    const label = [
      "tax",
      "packaging",
      "setup",
      "artwork",
      "insurance",
      "handling",
      "customization",
    ].includes(key)
      ? key
      : "remaining mandatory";
    const prompt = freight
      ? "What is the total freight charge to deliver all " +
        f.quantity +
        " " +
        f.unit +
        (f.destinations ? " to " + f.destinations.join(" and ") : "") +
        "?"
      : fee
        ? "What is the total " + label + " charge for this order?"
        : issue.question;
    if (!asked.has(prompt))
      asked.set(prompt, { prompt, source: issue.source, code: issue.code, money: fee });
  }
  return [...asked.values()].slice(0, 24);
}
