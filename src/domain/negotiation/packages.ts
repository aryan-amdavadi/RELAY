import type { Policy, Issue, Change } from "./contracts";
import { describe } from "./changes";
import type { Commercial } from "./normalize";
export function* packages(x: Commercial, p: Policy) {
  const issues = (Object.keys(p.request) as Issue[])
    .filter((k) => p.allow.includes(k) && !p.prohibit.includes(k))
    .sort();
  function* combinations(size: number, start: number, patch: Change): Generator<Change> {
    if (!size) {
      yield patch;
      return;
    }
    for (let i = start; i <= issues.length - size; i++)
      yield* combinations(size - 1, i + 1, { ...patch, [issues[i]]: p.request[issues[i]] });
  }
  for (let n = 1; n <= issues.length; n++)
    for (const patch of combinations(n, 0, {})) {
      const delta = describe(x, p, patch);
      if (!delta.length) continue;
      const change: Change = Object.fromEntries(delta.map((d) => [d.key, d.to]));
      const k = delta[0].key;
      const family =
        delta.length > 1
          ? "Balanced bundle"
          : k === "unit"
            ? "Price"
            : k === "quantity"
              ? "Volume"
              : k === "shift"
                ? "Delivery"
                : ["days", "deposit"].includes(k)
                  ? "Payment"
                  : ["inspection", "warranty"].includes(k)
                    ? "Risk reduction"
                    : "Total cost";
      yield {
        family,
        delta,
        change,
        notice: "Private proposal only. No supplier acceptance or commitment.",
      };
    }
}
export type Package = ReturnType<typeof packages> extends Generator<infer T> ? T : never;
