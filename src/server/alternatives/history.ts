import "server-only";
import { z } from "zod";
import { hash, settings, resultRef } from "../../domain/alternatives/contracts";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import type { study } from "./source";
export const snapshot = z.strictObject({
  simulation: z.int().positive().optional(),
  config: settings,
  selected: z.array(hash).max(3),
  results: z.array(resultRef).max(32),
  parent: z.int().nonnegative(),
  signature: hash,
  action: z.enum(["save", "approve", "cancel", "handoff", "draft"]),
  choice: hash.optional(),
  threads: z.array(z.uuid()).max(5).default([]),
});
export type Snapshot = z.infer<typeof snapshot>;
export async function history(c: Context, x: Awaited<ReturnType<typeof study>>) {
  const args = [c.org, x.ref.id, x.current.revision, x.ref.head, c.uid];
  const { rows } = await c.db.query(
    "select revision,stamp,request,digest,body from alternative_run where org=$1 and brief=$2 and number=$3 and plan=$4 and actor=$5 order by revision desc limit 30",
    args,
  );
  const latest = Number(rows[0]?.revision ?? 0);
  function read(revision: number) {
    const r = rows.find((r) => r.revision === revision);
    ensure(r && r.stamp === x.input.stamp && r.digest === fingerprint(r.body), 409);
    const body = snapshot.parse(r.body);
    ensure(body.simulation === x.ref.simulation, 409);
    return body;
  }
  async function append(request: string, body: Snapshot, stop: () => boolean) {
    const normalized = snapshot.parse(body),
      digest = fingerprint(normalized);
    const duplicate = rows.find((r) => r.request === request);
    ensure(!stop(), 409);
    if (duplicate) {
      ensure(
        duplicate.revision === latest &&
          duplicate.digest === digest &&
          duplicate.stamp === x.input.stamp,
        409,
      );
      return latest;
    }
    ensure(body.parent === latest, 409);
    await c.db.query(
      "insert into alternative_run(org,brief,number,plan,actor,revision,request,stamp,digest,body) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [...args, latest + 1, z.uuid().parse(request), x.input.stamp, digest, normalized],
    );
    ensure(!stop(), 409);
    return latest + 1;
  }
  return {
    latest,
    read,
    append,
    versions: rows
      .filter((r) => r.stamp === x.input.stamp)
      .map((r) => ({ revision: Number(r.revision), action: read(r.revision).action })),
  };
}
