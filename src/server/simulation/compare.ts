import type { Resolved } from "./source";
import { snapshot } from "../coalition/plans";
import { evaluate } from "../../domain/coalition/search";
import { project } from "../../domain/simulation/projection";
import { model, type Model, type Scenario } from "../../domain/simulation/model";
import { execute } from "../../domain/simulation/run";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { price } from "../../domain/simulation/outcome";
import { project as offers } from "../pricing/project";
export function equivalent(a: Model, b: Model, s: Scenario) {
  const changes = [];
  for (const ch of s.changes) {
    const t = a.tasks.find((t) => t.id === ch.task);
    if (!t) return null;
    const matches = b.tasks.filter(
      (x) => x.stage === t.stage && x.kind === t.kind && x.units === t.units,
    );
    if (
      ch.target !== "task" ||
      matches.length !== 1 ||
      a.tasks.filter((x) => x.stage === t.stage && x.kind === t.kind).length !== 1
    )
      return null;
    changes.push({ ...ch, task: matches[0].id });
  }
  return { ...s, changes };
}
export async function comparisons(
  c: Context,
  s: Resolved,
  keys: string[],
  cases: Scenario[],
  stop: () => boolean,
) {
  const { rows } = await c.db.query(
    "select revision,digest,body,lifecycle from coalition_plan where org=$1 and brief=$2 and number=$3 and revision<$4 order by revision desc limit 12",
    [c.org, s.ref.id, s.revision, s.ref.head],
  );
  const source = project(s);
  const available: { key: string; label: string; m: Model }[] = [];
  for (const row of rows) {
    if (row.lifecycle === "archived") break;
    if (row.digest !== fingerprint(row.body)) continue;
    const old = snapshot.parse(row.body);
    if (
      old.stamp !== s.src.stamp ||
      old.scope !== s.src.scope ||
      fingerprint(old.graph) !== fingerprint(s.graph)
    )
      continue;
    const parts = old.selection.map((a) => {
      const candidate = s.src.options.find((o) => o.id === a.id);
      ensure(candidate?.active, 409);
      return { candidate, count: a.count };
    });
    const plan = evaluate(s.graph, parts, s.src.scope, s.asOf);
    if (plan.key === s.plan.key) continue;
    const m = project({ ...s, parts, plan, search: old.search as Resolved["search"] });
    available.push({ key: row.digest, label: "Rechecked selection from revision " + row.revision, m });
  }
  if (s.src.baseline.length) {
    const whole = await offers(c, { brief: s.ref.id }, () => new Date(s.asOf));
    for (const entry of whole.entries) {
      const decision = s.src.baseline.find((v) => v.source.digest === entry.source.digest)?.decision;
      if (
        !decision ||
        !entry.input.arrivalWindow ||
        !entry.input.scopeMatches ||
        entry.input.quoteQuantity !== source.demand ||
        entry.quote.currency !== source.currency ||
        !decision.expiry ||
        !["EXACT", "BOUNDED", "RANGE", "OPEN"].includes(decision.state)
      )
        continue;
      const [lo, hi] = entry.input.arrivalWindow.map(
        (d) => (Date.parse(d) - Date.parse(s.day)) / 3600000,
      );
      if (lo < 0 || hi < lo || hi > 8760) continue;
      const m = model.parse({
        ...source,
        sourceSearch: "Whole order · scoped arrival window",
        tasks: [
          {
            id: "shipment",
            stage: "delivery",
            kind: "delivery",
            resource: "quotedWindow",
            units: source.demand,
            duration: lo,
            maximum: hi,
            source: "whole",
          },
        ],
        issues: decision.issues.map((i) => ({
          reason: i.code,
          check: i.code.endsWith("CONFLICT") ? "FAIL" : "UNKNOWN",
        })),
        charges: [
          {
            id: "delivered",
            source: "whole",
            currency: source.currency,
            bounds: [decision.lower ?? 0, decision.upper ?? null],
            advance: decision.cost?.cash.advance,
            refundable: decision.cost?.cash.refundable,
          },
        ],
      });
      available.push({ key: entry.source.digest, label: "Whole offer " + (available.length + 1), m });
    }
  }
  ensure(new Set(keys).size === keys.length, 422);
  const columns = keys.map((key) => {
    const alt = available.find((a) => a.key === key);
    ensure(alt, 409);
    const { label, m } = alt;
    return {
      key,
      label,
      source: m,
      price: price(m),
      baseline: execute(m, {}, {}, stop),
      runs: cases.map((x) => {
        const scenario = equivalent(source, m, x);
        if (!scenario || (m.sourceSearch.startsWith("Whole") && x.changes.length)) return null;
        return execute(m, scenario, {}, stop);
      }),
    };
  });
  return { choices: available.map(({ label, key }) => ({ label, key })), columns };
}
