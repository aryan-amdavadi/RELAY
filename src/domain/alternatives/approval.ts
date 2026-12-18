import type { Rule } from "./constraints";
export type Permission = { stamp: string; key: string; actor: string; revision: number };
export function authorized(grant: Permission | undefined, expected: Permission) {
  return (
    !!grant &&
    grant.actor === expected.actor &&
    grant.key === expected.key &&
    grant.stamp === expected.stamp &&
    grant.revision === expected.revision
  );
}
export function extension(days: number | null, extra: number) {
  if (!extra || days === null || days + extra > 365) return null;
  return {
    original: days,
    proposed: days + extra,
    reason: "Explore a later arrival",
    benefit: "More calendar options",
    downside: "Later delivery",
    evidence: "Confirm amended deadline in a new brief",
    approval: "Review only. The current deadline is binding.",
  };
}
export function review(rules: Rule[], approved: boolean): Rule[] {
  return rules.map((r) =>
    r.outcome === "approval" && approved
      ? {
          kind: "conditional",
          outcome: "unknown",
          reason: "Exploration approved. Reconfirm changed scope separately.",
        }
      : r,
  );
}
