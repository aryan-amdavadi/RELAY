import "server-only";
import { z } from "zod";
import { resource } from "../services/authorization";
import { ensure, type Context } from "../services/access";
import { preferences } from "../services/settings";
import { confirmed, hydrate, publicRef } from "../matching/sources";
import { demand } from "../matching/map";
import { poolFor } from "../matching/pool";
import { eligible, policy } from "../../domain/scout/planning";
import { fingerprint } from "../intelligence/dna";
import { recipe, propose, localDay } from "../../domain/coalition/decompose";
import { seeds } from "../../domain/coalition/candidates";
import { topology } from "../../domain/coalition/graph";
import { project } from "../pricing/project";
import { reconcile } from "./evidence";
import { assess } from "../../domain/pricing/assess";
export const proposal = z.strictObject({ id: z.uuid(), recipe: recipe.prefault({}) });
export async function context(c: Context, raw: unknown, edit = false, now = new Date()) {
  const { id, recipe: r } = proposal.parse(raw),
    current = await resource(c, id);
  const { intent, dna } = await confirmed(c, id, current.revision, current.version, edit);
  const b = demand(intent),
    t = { asOf: now.toISOString(), timeZone: String((await preferences(c)).zone) },
    day = localDay(t.asOf, t.timeZone);
  const graph = propose(intent, b, r, day);
  if (b.arriveBy && b.arriveBy.slice(0, 10) < day) graph.strict = true;
  if (
    b.additional.length ||
    b.packSize ||
    b.extra.some((e) => e.field === "order scope" || e.field === "scope")
  )
    graph.coverage.push({
      ref: "additional-scope",
      field: "multi-stop, pack or quantity scope",
      task: null,
      required: true,
    });
  const { need } = topology(graph);
  const scope = fingerprint([1, c.org, id, dna, current.version, graph, day, t.timeZone]);
  const pool = await poolFor(c, b, t, 50);
  const publications = await hydrate(c, pool.ids, t);
  const { rows } = await c.db.query(
    `select pp.id,f.version,f.settings from passport pp join scout_settings f on f.org=pp.org where pp.id=any($1::text[]) and pp.org<>$2 and not exists (select 1 from inquiry i where i.org=$2 and i.recipient=pp.org and i.blocked) for share of f nowait`,
    [pool.ids, c.org],
  );
  const enabled = new Set(
    rows
      .filter((x) => eligible(policy.parse(x.settings), b, intent.fields.category.value, t.asOf))
      .map((x) => x.id),
  );
  const allowed = (
    await c.db.query("select profile,id from passport where id=any($1::text[])", [[...enabled]])
  ).rows;
  const active = publications.filter((p) => allowed.some((a) => publicRef(a.profile) === p.ref));
  const options = graph.tasks.flatMap((task) =>
    active.flatMap((p) => seeds(task, p, scope).slice(0, 1)),
  );
  await reconcile(c, id, graph.revision, options, t.asOf);
  const offers = await project(c, { brief: id }, () => now);
  const baseline = offers.entries.map((e) => ({
    name: e.name,
    source: e.source,
    decision: assess(e.input),
  }));
  const stamp = fingerprint([
    scope,
    active.map((a) => a.dna),
    options,
    baseline,
    rows
      .filter((a) => enabled.has(a.id))
      .map((a) => [a.id, a.version])
      .sort(),
  ]);
  return {
    brief: id,
    version: current.version,
    graph,
    day,
    scope,
    stamp,
    recipe: r,
    options,
    baseline,
    truncated: pool.truncated || offers.truncated || active.some((a) => a.claims.length > 1),
    quantities: Object.fromEntries(need),
    asOf: t.asOf,
  };
}
export type Source = Awaited<ReturnType<typeof context>>;
export function verify(s: Source, digest: string) {
  ensure(s.stamp === digest, 409);
}
