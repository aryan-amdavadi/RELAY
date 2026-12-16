import { questions } from "../matching/explain";
import type { Buyer, Check } from "../matching/contracts";
export const kinds = [
  "BOOLEAN",
  "INTEGER",
  "MONEY",
  "DATE_RANGE",
  "TEXT",
  "SPECIFICATION",
  "DATE",
  "DURATION",
  "ENUM",
  "DECIMAL",
  "QUANTITY",
] as const;
export type Kind = (typeof kinds)[number];
export type Ask = {
  id: string;
  ids: string[];
  supplier: string;
  category: string;
  reason: string[];
  reference: string[];
  prompt: string;
  kind: Kind;
  priority: number;
  required: boolean;
  source: "RULES_V1";
  status: "OPEN";
  dependsOn?: string;
};
const answers: Record<string, Kind> = {
  budget: "MONEY",
  capacity: "QUANTITY",
  delivery: "DATE_RANGE",
  dimensions: "SPECIFICATION",
  verification: "TEXT",
  approval: "DATE",
  production: "DURATION",
  dispatch: "DATE",
  method: "TEXT",
  artwork: "TEXT",
};
export function coverage(b: Buyer, checks: Check[], supplier: string, limit = 24) {
  const hard = checks.filter((k) => k.mandatory);
  const rows = questions(b, hard);
  const asks: Ask[] = [];
  for (const r of rows) {
    const set = hard.filter((k) => r.ids.includes(k.id)),
      first = set[0];
    if (r.recipient === "Buyer" || asks.length >= limit) continue;
    const category = first.dimension;
    const kind =
      answers[category] ??
      ([
        "product",
        "material",
        "personalization",
        "quantity",
        "region",
        "customization",
        "printing",
        "packaging",
        "finishing",
        "color",
        "construction",
      ].includes(category)
        ? "BOOLEAN"
        : "TEXT");
    const id = first.id;
    asks.push({
      id,
      ids: r.ids,
      supplier,
      category,
      reason: set.map((k) => k.reason),
      reference: set.map((k) => k.reference),
      prompt: r.question,
      kind,
      priority: asks.length + 1,
      required: true,
      source: "RULES_V1",
      status: "OPEN",
      dependsOn:
        category === "delivery" && hard.some((k) => k.id === "region" && k.verdict === "UNKNOWN")
          ? "region"
          : undefined,
    });
  }
  const matrix = hard.map((k) => {
    const q = asks.find((a) => a.ids.includes(k.id));
    const status =
      k.verdict === "PASS"
        ? "SUPPORTED"
        : k.verdict === "FAIL"
          ? "INCOMPATIBLE"
          : q
            ? "COVERED"
            : rows.some((r) => r.recipient === "Buyer" && r.ids.includes(k.id))
              ? "BUYER"
              : k.reason === "UNRESOLVED_TERM"
                ? "UNSUPPORTED_SCHEMA"
                : "DEFERRED_LIMIT";
    return { id: k.id, status, question: q?.id, reason: k.reason };
  });
  return {
    matrix,
    asks,
    total: hard.length,
    open: hard.filter((k) => k.verdict === "UNKNOWN").length,
    covered: matrix.filter((k) => k.status === "COVERED").length,
  };
}
