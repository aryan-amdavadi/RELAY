import "server-only";
import type { Context } from "../services/access";
import { concepts } from "../../domain/intelligence/concepts";
import type { PublicClaim } from "../../domain/suppliers/passport";
import { freshness } from "../../domain/evidence/freshness";
import { retrievalQuery, expansion } from "./retrieval";
type Row = {
  id: string;
  version: number;
  supplier: string;
  k: PublicClaim;
  pos: string;
  direct: boolean;
  related: boolean;
  lexical: boolean;
  fields: string[];
};
export async function candidates(c: Context, q: unknown) {
  const e = expansion(q);
  const { rows } = await c.db.query<Row>(retrievalQuery(q));
  return rows.map(({ id, version, supplier, k, pos, direct, related, lexical, fields }) => {
    const matched = concepts(
      [k.process, k.name, ...k.products, ...k.materials, ...k.customization].join(", "),
    ).filter((m) => [...e.direct, ...e.adjacent].includes(m.id));
    return {
      id: id + "." + pos,
      version,
      supplier,
      fields,
      process: k.process,
      matched: matched.map((m) => m.id),
      strategies: [direct && "Concept or alias", lexical && "Text", related && "Related concept"].filter(
        Boolean,
      ),
      support: k.support,
      fresh: freshness(
        { observed: new Date(k.observed), expires: k.expiry ? new Date(k.expiry) : null },
        new Date(),
      ),
      limits: [k.conditions, ...k.limits].filter(Boolean),
      quantity: (k.min ?? "?") + " – " + (k.max ?? "?") + " " + k.unit,
      missing: [
        !k.lead && "lead time",
        (!k.min || !k.max) && "order limits",
        !k.evidence.length && "evidence",
      ].filter(Boolean),
    };
  });
}
export type Candidate = Awaited<ReturnType<typeof candidates>>[number];
