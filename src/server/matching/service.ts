import "server-only";
import { request, versions, clock, type Request } from "../../domain/matching/contracts";
import { changes } from "../../domain/matching/changes";
import { questions } from "../../domain/matching/explain";
import { ensure, type Context } from "../services/access";
import { confirmed } from "./sources";
import { report, metadata, record, scope, toggle } from "./records";
import { poolFor, page, sorted } from "./pool";
import { demand, type Candidate } from "./map";
import { fingerprint } from "../intelligence/dna";
import { preferences } from "../services/settings";
function visible(r: Candidate, x: Request, saved: Set<string>) {
  const f = x.filters;
  return (
    (!f.saved || saved.has(r.ref)) &&
    (f.group === "ALL" || r.outcome === f.group) &&
    (!f.capability || [r.process, r.label].includes(f.capability)) &&
    (!f.region || r.regions.includes(f.region)) &&
    (!f.evidence || evidence(r).includes(f.evidence)) &&
    (!f.dimension ||
      r.checks.some((k) => k.mandatory && k.verdict === "UNKNOWN" && k.dimension === f.dimension))
  );
}
const evidence = (r: Candidate) => (r.evidence.length ? r.evidence.map((x) => x.state) : ["Undisclosed"]);
const unique = (a: string[]) => Array.from(new Set(a.filter(Boolean))).sort();
export async function matching(
  c: Context,
  raw: unknown,
  now = () => new Date(),
  between?: () => Promise<void>,
) {
  const x = request.parse(raw);
  const mutation = ["save", "remove"].includes(x.action),
    compare = x.action === "compare",
    start = x.action === "start";
  ensure(
    new Set(x.refs).size === x.refs.length &&
      (mutation ? x.refs.length === 1 : compare ? x.refs.length >= 2 : !x.refs.length),
    422,
  );
  ensure(!x.cursor || (x.action === "read" && x.run && x.state), 422);
  ensure(start ? !x.run && !x.state : x.run, 422);
  const { intent } = await confirmed(c, x.id, x.revision, x.version, start || mutation);
  const b = demand(intent);
  const zone = (await preferences(c)).zone;
  const t = clock.parse({ asOf: now().toISOString(), timeZone: zone });
  let prior: string | undefined;
  if (!start) {
    const {
      rows: [row],
    } = await c.db.query(
      "select state,cap from match_run where org=$1 and brief=$2 and number=$3 and id=$4",
      [...scope(c, x), x.run],
    );
    ensure(row, 404);
    ensure(row.cap === x.limit, 409);
    prior = row.state;
  }
  const { all, truncated } = await poolFor(c, b, t, x.limit, between);
  const { state, data } = metadata(all, t, truncated, x);
  const stale = !!prior && prior !== state;
  if (mutation || compare || x.cursor) ensure(x.state === state && !stale, 409);
  const selected = x.refs.map((ref) => {
    const r = all.find((a) => a.ref === ref);
    ensure(r, 409);
    return r;
  });
  if (mutation) await toggle(c, x, selected[0]);
  const run = start ? await record(c, x, { state, data }) : x.run!;
  const savedRows = await c.db.query(
    "select supplier,publication from shortlist where org=$1 and brief=$2 and number=$3",
    scope(c, x),
  );
  const saved = new Set(
    savedRows.rows
      .filter((s) => all.some((r) => r.ref === s.supplier && r.publication === s.publication))
      .map((s) => String(s.supplier)),
  );
  const choices = {
    dimension: unique(
      all.flatMap((r) =>
        r.checks.filter((k) => k.mandatory && k.verdict === "UNKNOWN").map((k) => k.dimension),
      ),
    ),
    region: unique(all.flatMap((r) => r.regions)),
    capability: unique(all.flatMap((r) => [r.process, r.label])),
    evidence: unique(all.flatMap(evidence)),
  };
  for (const key of ["dimension", "region", "capability", "evidence"] as const) {
    const term = x.filters[key];
    if (term && !choices[key].includes(term)) {
      if (stale) delete x.filters[key];
      else ensure(false, 422);
    }
  }
  const list = sorted(
    all.filter((a) => visible(a, x, saved)),
    x.filters.sort,
  );
  const identity = fingerprint([c.uid, c.org, run, state, x.id, x.revision, versions]);
  const current = page(list, x.filters, identity, x.cursor);
  const {
    rows: [previous],
  } = await c.db.query(
    "select number,report from match_run where org=$1 and brief=$2 and (number<$3 or number=$3 and state<>$4) order by created desc,id limit 1",
    [...scope(c, x), state],
  );
  const priorReport = report.safeParse(previous?.report);
  const present = (r: Candidate) => ({
    ...r,
    saved: saved.has(r.ref),
    differences: priorReport.success
      ? changes(
          priorReport.data.items.find((item) => item.ref === r.ref),
          r,
        )
      : [],
    questions: questions(b, r.checks),
  });
  const open = all.flatMap((r) =>
    r.checks.filter((k) => k.mandatory && k.verdict === "UNKNOWN").map((k) => k.dimension),
  );
  const gaps = unique(open)
    .map((d) => ({
      dimension: d,
      count: all.filter((r) =>
        r.checks.some((k) => k.dimension === d && k.verdict === "UNKNOWN" && k.mandatory),
      ).length,
    }))
    .sort((a, b) => b.count - a.count);
  const history = await c.db.query(
    "select id,number,created,cap from match_run where org=$1 and brief=$2 order by created desc,id limit 10",
    [c.org, x.id],
  );
  return {
    run,
    state,
    stale,
    versions,
    revision: x.revision,
    filters: x.filters,
    limit: x.limit,
    asOf: t.asOf,
    zone: t.timeZone,
    truncated,
    complete: !truncated && all.every((r) => r.complete),
    examined: all.length,
    shown: list.length,
    next: current.next,
    groups: {
      COMPATIBLE: all.filter((a) => a.outcome === "COMPATIBLE").length,
      NEEDS_CONFIRMATION: all.filter((a) => a.outcome === "NEEDS_CONFIRMATION").length,
      CONFLICT: all.filter((a) => a.outcome === "CONFLICT").length,
    },
    gaps,
    choices,
    rows: current.rows.map(present),
    comparison: selected.map(present),
    previousRevision: previous ? Number(previous.number) : null,
    history: history.rows.map((r) => ({
      id: String(r.id),
      revision: Number(r.number),
      created: r.created.toISOString() as string,
      limit: Number(r.cap),
    })),
  };
}
export type Results = Awaited<ReturnType<typeof matching>>;
