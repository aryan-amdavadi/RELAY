import "server-only";
import { reference, type Study } from "../../domain/alternatives/contracts";
import { resolve } from "../simulation/source";
import { simulate } from "../simulation/service";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
export async function study(c: Context, raw: unknown, edit = false) {
  const ref = reference.parse(raw);
  const key = { id: ref.id, head: ref.head };
  const current = await resolve(c, key, edit);
  const replay = await simulate(c, {
    ...key,
    operation: ref.simulation ? "view" : "open",
    revision: ref.simulation,
    stamp: current.stamp,
  });
  ensure(current.stamp === replay.stamp && replay.summary.complete, 409);
  const { graph, parts, day, zone, asOf, src } = current;
  const input: Study = {
    graph,
    parts,
    day,
    zone,
    asOf,
    scope: src.scope,
    options: src.options,
    cases: ref.simulation ? replay.cases : [],
    truncated: src.truncated,
    stamp: fingerprint([ref, current.stamp, replay.signature]),
  };
  return { input, current, history: replay.history, ref };
}
