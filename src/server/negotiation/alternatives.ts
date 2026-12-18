import "server-only";
import { alternatives } from "../alternatives/service";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { resolveOffer } from "./source";
export async function context(c: Context, raw: unknown) {
  const { ref, pool, focus, stamp } = await resolveOffer(c, raw);
  const { rows } = await c.db.query(
    "select revision,lifecycle from coalition_plan where org=$1 and brief=$2 and number=$3 order by revision desc limit 1",
    [c.org, ref.brief, focus.source.confirmed],
  );
  const plan = rows[0]?.lifecycle === "reviewed" ? Number(rows[0].revision) : null;
  const source = { id: ref.brief, head: ref.plan, simulation: ref.simulation };
  const open = ref.plan ? await alternatives(c, { operation: "open", source }) : null;
  if (open)
    ensure(
      open.summary.quantity === focus.input.buyerQuantity &&
        open.summary.unit === focus.input.unit &&
        open.summary.currency === focus.input.currency,
      409,
    );
  const saved =
    ref.alternative && open
      ? await alternatives(c, {
          operation: "view",
          source,
          revision: ref.alternative,
          stamp: open.stamp,
        })
      : null;
  if (ref.alternative) ensure(saved?.report, 409);
  const finder =
    saved?.report ??
    (open
      ? (
          await alternatives(c, {
            operation: "run",
            source,
            stamp: open.stamp,
            config: { categories: ["specification"], budget: 1 },
          })
        ).report
      : undefined);
  if (open) ensure(finder, 409);
  return {
    pool,
    focus,
    ref,
    plan,
    simulations: open?.simulations ?? [],
    versions: open?.versions.filter((v) => v.action === "save") ?? [],
    finder: finder ?? undefined,
    stamp: fingerprint([stamp, open?.stamp, finder]),
  };
}
