import "server-only";
import { z } from "zod";
import { versions, ref, verdict, type Request, type Clock } from "../../domain/matching/contracts";
import type { Candidate } from "./map";
import type { Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
export const report = z.strictObject({
  versions: z.object({ engine: z.int(), rules: z.int(), registry: z.int() }),
  asOf: z.iso.datetime({ offset: true }),
  timeZone: z.string(),
  truncated: z.boolean(),
  filterHash: ref,
  items: z
    .array(
      z.strictObject({
        ref,
        publication: z.int(),
        key: z.string(),
        reasons: z.array(z.tuple([z.string(), verdict, z.string()])),
      }),
    )
    .max(500),
});
export function metadata(rows: Candidate[], t: Clock, truncated: boolean, x: Request) {
  const data = report.parse({
    versions,
    ...t,
    truncated,
    filterHash: fingerprint(x.filters),
    items: rows.map((r) => ({
      ref: r.ref,
      publication: r.publication,
      key: r.key,
      reasons: r.checks.map((k) => [k.id, k.verdict, k.reason]),
    })),
  });
  return {
    data,
    state: fingerprint([x.revision, x.version, versions, t.timeZone, x.limit, truncated, rows]),
  };
}
export const scope = (c: Context, x: Request) => [c.org, x.id, x.revision];
export async function record(c: Context, x: Request, snapshot: ReturnType<typeof metadata>) {
  const { state, data } = snapshot;
  const signature = fingerprint([state, data.filterHash]);
  const {
    rows: [row],
  } = await c.db.query(
    `insert into match_run(org,brief,number,actor,signature,cap,state,report) values($1,$2,$3,$4,$5,$6,$7,$8)
 on conflict(org,brief,number,actor,signature) do update set signature=excluded.signature returning id`,
    [...scope(c, x), c.uid, signature, x.limit, state, data],
  );
  return row.id as string;
}
export async function toggle(c: Context, x: Request, item: Pick<Candidate, "ref" | "publication">) {
  if (x.action === "save")
    await c.db.query(
      `insert into shortlist(org,brief,number,supplier,publication,actor) values($1,$2,$3,$4,$5,$6)
 on conflict(org,brief,number,supplier) do update set publication=excluded.publication,actor=excluded.actor`,
      [...scope(c, x), item.ref, item.publication, c.uid],
    );
  else if (x.action === "remove")
    await c.db.query(
      "delete from shortlist where org=$1 and brief=$2 and number=$3 and supplier=$4 and publication=$5",
      [...scope(c, x), item.ref, item.publication],
    );
}
