import { createHash } from "node:crypto";
import { concepts, registryVersion } from "../../domain/intelligence/concepts";
import type { Intent } from "../../domain/intent/schemas";
export function fingerprint(v: unknown) {
  return createHash("sha256")
    .update(
      JSON.stringify(v, (_, x) =>
        x && typeof x === "object" && !Array.isArray(x)
          ? Object.fromEntries(
              Object.keys(x)
                .sort()
                .map((k) => [k, x[k]]),
            )
          : x,
      ),
    )
    .digest("hex");
}
export function intentDNA(i: Intent) {
  const constraints = i.constraints.map(
    ({ field, value, unit, priority, operator, count, money, date, method, evidence }) => ({
      field,
      value,
      unit,
      priority,
      operator,
      count,
      money,
      date,
      method,
      evidence: evidence.map(({ start, end }) => ({ start, end })),
    }),
  );
  const canonical = {
    schema: 1,
    registryVersion,
    constraints,
    concepts: concepts(constraints.map((x) => x.value).join(", ")),
    unresolved: i.missing,
    deferred: i.deferred,
    ambiguities: i.ambiguities,
    conflicts: i.conflicts.map((x) => x.fields),
    confirmed: i.confirmed,
  };
  return {
    ...canonical,
    id: i.id,
    revision: i.revision,
    created: i.updated,
    fingerprint: fingerprint(canonical),
  };
}
