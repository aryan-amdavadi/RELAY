import type { Status, Settings } from "./contracts";
import type { Part, Issue } from "../coalition/model";
export type Rule = {
  kind: "hard" | "soft" | "conditional" | "unknown";
  outcome: "pass" | "fail" | "unknown" | "approval" | "na";
  reason: string;
};
export function verdict(rules: Rule[]): Status {
  const checks = rules.filter((r) => r.kind !== "soft");
  return checks.some((x) => x.outcome === "fail")
    ? "REJECTED"
    : checks.some((x) => x.outcome === "approval")
      ? "APPROVAL"
      : checks.some((x) => x.outcome === "unknown")
        ? "CONDITIONAL"
        : "FEASIBLE";
}
export function rules(parts: Part[], issues: Issue[], s: Settings): Rule[] {
  const out: Rule[] = issues.map((i) => ({
    kind: i.kind === "conflict" ? "hard" : "unknown",
    outcome: i.kind === "conflict" ? "fail" : "unknown",
    reason: i.reason,
  }));
  const ids = new Set(parts.map((p) => p.candidate.supplier));
  if (ids.size > s.maxSuppliers || s.exclude.some((id) => ids.has(id)))
    out.push({ kind: "hard", outcome: "fail", reason: "Supplier restrictions violated" });
  out.push({
    kind: "soft",
    outcome: !s.preferred ? "na" : ids.has(s.preferred) ? "pass" : "fail",
    reason: "Preferred participant",
  });
  for (const cert of s.certifications)
    out.push({
      kind: "hard",
      outcome: "unknown",
      reason: "Independent certification required · " + cert,
    });
  return out;
}
