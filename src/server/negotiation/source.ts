import "server-only";
import { source, engine } from "../../domain/negotiation/contracts";
import { project } from "../pricing/project";
import { resource } from "../services/authorization";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { timing } from "../../domain/pricing/assess";
export async function resolveOffer(c: Context, raw: unknown) {
  const ref = source.parse(raw);
  const r = await resource(c, ref.brief);
  await resource(c, ref.brief, r.version);
  const pool = await project(c, { brief: ref.brief });
  const focus = pool.entries.find((a) => a.source.inquiry === ref.inquiry);
  ensure(focus && focus.source.number === ref.number && focus.source.revision === ref.revision, 409);
  const stamp = fingerprint([
    engine,
    ref,
    pool.scope,
    pool.now.slice(0, 10),
    pool.entries.map((a) => [a.source, a.lockVersion, timing(a.input), a.checks, a.input.openCondition]),
  ]);
  return { ref, focus, pool, stamp };
}
export type Resolved = Awaited<ReturnType<typeof resolveOffer>>;
