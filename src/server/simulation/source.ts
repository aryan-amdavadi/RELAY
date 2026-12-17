import "server-only";
import { z } from "zod";
import { Denied, ensure, type Context } from "../services/access";
import { resource } from "../services/authorization";
import { preferences } from "../services/settings";
import { context, verify } from "../coalition/context";
import { snapshot } from "../coalition/plans";
import { evaluate } from "../../domain/coalition/search";
import { fingerprint } from "../intelligence/dna";
import { units } from "../../domain/coalition/model";
import { version } from "../../domain/simulation/model";
export class Unavailable extends Denied {
  constructor() {
    super(409);
  }
}
export const reference = z.strictObject({ id: z.uuid(), head: units });
export type Reference = z.infer<typeof reference>;
export async function resolve(c: Context, raw: unknown, edit = false, now = new Date()) {
  const ref = reference.parse(raw);
  const current = await resource(c, ref.id);
  const {
    rows: [row],
  } = await c.db.query(
    "select revision,lifecycle,digest,body from coalition_plan where org=$1 and brief=$2 and number=$3 order by revision desc limit 1 for share",
    [c.org, ref.id, current.revision],
  );
  ensure(
    row &&
      row.lifecycle === "reviewed" &&
      row.revision === ref.head &&
      fingerprint(row.body) === row.digest,
    409,
  );
  const saved = snapshot.parse(row.body);
  const src = await context(c, { id: ref.id, recipe: saved.recipe }, edit, now);
  if (saved.selection.some((a) => !src.options.some((o) => o.id === a.id && o.active)))
    throw new Unavailable();
  verify(src, saved.stamp);
  ensure(
    saved.scope === src.scope &&
      saved.revision === ref.head &&
      fingerprint(saved.graph) === fingerprint(src.graph),
    409,
  );
  const parts = saved.selection.map(({ id, count }) => {
    const candidate = src.options.find((o) => o.id === id);
    ensure(candidate && candidate.active, 409);
    return { candidate, count };
  });
  const plan = evaluate(src.graph, parts, src.scope, src.asOf);
  const search = z
    .object({
      complete: z.boolean(),
      termination: z.string(),
      evaluated: z.int(),
      limits: z.object({ plans: z.int(), states: z.int(), perTask: z.int(), ms: z.int() }),
    })
    .parse(saved.search);
  const zone = String((await preferences(c)).zone);
  const stamp = fingerprint([version, row.digest, src.stamp, plan.key, zone]);
  return {
    ref,
    plan,
    parts,
    graph: src.graph,
    day: src.day,
    zone,
    search,
    stamp,
    asOf: src.asOf,
    revision: current.revision as number,
    digest: String(row.digest),
    src,
    settings: saved.settings,
  };
}
export type Resolved = Awaited<ReturnType<typeof resolve>>;
