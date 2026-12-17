import "server-only";
import { inquire } from "../coalition/inquiries";
import { z } from "zod";
import { comparisons } from "./compare";
import { reference, resolve } from "./source";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { canonical, scenario, version, ref } from "../../domain/simulation/model";
import { project } from "../../domain/simulation/projection";
import { execute } from "../../domain/simulation/run";
import { aggregate } from "../../domain/simulation/batch";
import { explain, sensitivity } from "../../domain/simulation/sensitivity";
const list = z.array(scenario).min(1).max(8);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const command = reference.extend({
  operation: z.enum(["open", "run", "save", "view", "refresh", "export", "draft"]),
  stamp: hash.optional(),
  revision: z.int().nonnegative().optional(),
  request: z.uuid().optional(),
  cases: list.optional(),
  probe: ref.optional(),
  compare: z.array(hash).max(2).default([]),
});
export async function simulate(c: Context, raw: unknown, cancel = () => false) {
  const x = command.parse(raw),
    op = x.operation,
    id = x.id,
    head = x.head;
  const key = { id, head },
    edit = op === "save" || op === "draft";
  const start = performance.now(),
    stop = () => cancel() || performance.now() - start > 6000;
  const source = await resolve(c, key, edit);
  const { revision, stamp, search, asOf } = source;
  ensure(!stop(), 409);
  if (op !== "open" && op !== "refresh") ensure(stamp === x.stamp, 409);
  const args = [c.org, id, revision, head];
  const { rows } = await c.db.query(
    "select revision,request,digest,stamp,body from simulation_run where org=$1 and brief=$2 and number=$3 and plan=$4 order by revision desc limit 20",
    args,
  );
  const latest = Number(rows[0]?.revision ?? 0);
  const m = project(source);
  const saved = op === "view" ? rows.find((r) => r.revision === x.revision) : null;
  if (op === "view")
    ensure(saved && saved.stamp === stamp && fingerprint(saved.body) === saved.digest, 409);
  const cases = list.parse(
    saved ? saved.body.cases : op === "open" || op === "refresh" ? [{}] : x.cases,
  );
  const baseline = execute(m, {}, {}, stop);
  const runs = cases.map((s) => execute(m, s, {}, stop));
  const changes = runs.map((r) => ("trace" in baseline && "trace" in r ? explain(baseline, r) : null));
  const summary = aggregate(
    runs.map((r, i) => ({ weight: cases[i].weight, result: "time" in r ? r : null })),
  );
  const probe = x.probe ? sensitivity(m, x.probe, 96, stop) : null;
  const signature = fingerprint([stamp, cases.map((s) => canonical(m, s))]);
  if (saved) ensure(saved.body.signature === signature, 409);
  const comparison = await comparisons(c, source, x.compare, cases, stop);
  const again = await resolve(c, key, edit);
  ensure(again.stamp === stamp && !stop(), 409);
  const member = await c.db.query("select role from membership where org=$1 and uid=$2 for share", [
    c.org,
    c.uid,
  ]);
  ensure(member.rows[0]?.role === c.role);
  let current = Number(saved?.revision ?? 0);
  if (op === "save") {
    ensure(summary.complete && x.request && x.revision !== undefined, 422);
    const duplicate = rows.find((r) => r.request === x.request);
    if (duplicate) {
      ensure(
        duplicate.revision === latest &&
          duplicate.body.signature === signature &&
          duplicate.body.parent === x.revision,
        409,
      );
      current = latest;
    } else {
      ensure(x.revision === latest, 409);
      current = latest + 1;
      const body = { version, signature, parent: latest, cases, asOf, summary };
      await c.db.query(
        "insert into simulation_run(org,brief,number,plan,revision,request,stamp,digest,body,actor) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [...args, current, x.request, stamp, fingerprint(body), body, c.uid],
      );
    }
  }
  ensure(!stop(), 409);
  const threads: string[] = [];
  if (op === "draft") {
    ensure(source.plan.issues.length > 0 && source.parts.length <= 5, 422);
    threads.push(...(await inquire(c, again.src, again.parts, again.digest)));
  }
  let record;
  if (op === "export") {
    await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Simulation export')", [
      c.org,
      c.uid,
    ]);
    record = {
      version,
      signature,
      asOf,
      head,
      revision,
      search,
      source: m,
      baseline,
      cases,
      runs,
      changes,
      summary,
      probe,
      comparison: comparison.columns.map(({ source, label, baseline, runs }) => ({
        source,
        label,
        baseline,
        runs,
      })),
      notice: "Advisory only. No capacity reserved.",
    };
  }
  ensure(!stop(), 409);
  const history = rows.map((r) => Number(r.revision));
  if (current > latest) history.unshift(current);
  return {
    threads,
    record,
    comparison,
    version,
    stamp,
    signature,
    asOf,
    savedAt: saved ? String(saved.body.asOf) : null,
    head,
    revision,
    search,
    source: m,
    baseline,
    cases,
    runs,
    changes,
    summary,
    history,
    current,
    probe,
  };
}
export type Report = Awaited<ReturnType<typeof simulate>>;
