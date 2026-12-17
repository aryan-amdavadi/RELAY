import { inquire } from "./inquiries";
import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { context, proposal, verify, type Source } from "./context";
import { fingerprint } from "../intelligence/dna";
import { comparePlans, priorities } from "../../domain/coalition/frontier";
import { evaluate, search, type Plan } from "../../domain/coalition/search";
import { draft, units, label } from "../../domain/coalition/model";
import { recipe } from "../../domain/coalition/decompose";
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const filters = z.strictObject({
  priority: z.enum(priorities).default("Cost"),
  suppliers: z.array(digest).max(50).default([]),
});
const review = proposal.extend({
  filters: filters.prefault({}),
  stamp: digest,
  confirmed: z.literal(true),
});
const assignment = z.strictObject({ id: label, count: units });
export const snapshot = draft.extend({
  recipe,
  stamp: digest,
  settings: filters,
  selection: z.array(assignment).min(1).max(20),
  decision: z.unknown(),
  search: z.unknown(),
});
export const command = z.discriminatedUnion("operation", [
  proposal.extend({ operation: z.literal("preview") }),
  review.extend({ operation: z.literal("search") }),
  review.extend({ operation: z.literal("compare"), choices: z.array(digest).min(1).max(3) }),
  review.extend({
    operation: z.literal("save"),
    head: z.int().nonnegative(),
    choice: digest,
    selection: snapshot.shape.selection,
  }),
  z.strictObject({
    operation: z.enum(["read", "export", "archive", "refresh", "draft"]),
    id: z.uuid(),
    head: units,
  }),
]);
function bind(s: Source, p: Plan) {
  return fingerprint([s.stamp, p.key]);
}
async function latest(c: Context, s: Source) {
  const { rows } = await c.db.query(
    "select revision,lifecycle,created,digest,body from coalition_plan where org=$1 and brief=$2 and number=$3 order by revision desc limit 2",
    [c.org, s.brief, s.graph.revision],
  );
  return rows;
}
function runSearch(s: Source, settings: z.infer<typeof filters>, cancel: () => boolean) {
  const focus = settings.suppliers;
  ensure(
    focus.every((ref) => s.options.some((o) => o.supplier === ref)),
    409,
  );
  const pool = s.options.filter((o) => !focus.length || focus.includes(o.supplier));
  const { results, coverage } = search(s.graph, pool, s.scope, s.asOf, {}, undefined, cancel);
  if (s.truncated) {
    coverage.complete = false;
    coverage.termination += " · retrieval limited";
    coverage.optimality = "Best known only";
  }
  const ranked = comparePlans(results, settings.priority);
  const list = [
    ...new Set([
      ...ranked.frontier.slice(0, 23),
      ...ranked.baseline.slice(0, 1),
      ...ranked.frontier,
      ...ranked.baseline,
      ...ranked.eligible,
      ...ranked.pending,
      ...ranked.conflicts,
    ]),
  ];
  return {
    coverage,
    counts: {
      eligible: ranked.eligible.length,
      pareto: ranked.frontier.length,
      pending: ranked.pending.length,
      conflict: ranked.conflicts.length,
    },
    plans: list
      .slice(0, 24)
      .map((p) => ({ ...p, choice: bind(s, p), frontier: ranked.frontier.includes(p) })),
  };
}
async function operate(c: Context, raw: unknown, cancel = () => false) {
  const x = command.parse(raw),
    op = x.operation;
  const s = await context(
    c,
    { id: x.id, recipe: "recipe" in x ? x.recipe : {} },
    !["read", "preview", "export"].includes(op),
  );
  const [row, prior] = await latest(c, s);
  const head = Number(row?.revision ?? 0);
  if (x.operation === "preview") return { head, source: s, archived: row?.lifecycle === "archived" };
  if ("head" in x) ensure(head === x.head, 409);
  async function append(body: z.infer<typeof snapshot>) {
    const key = fingerprint(body);
    await c.db.query(
      "insert into coalition_plan(org,brief,number,actor,revision,lifecycle,digest,body) values($1,$2,$3,$4,$5,$6,$7,$8)",
      [c.org, x.id, s.graph.revision, c.uid, head + 1, body.state, key, body],
    );
    return { head: head + 1, digest: key };
  }
  if (x.operation === "compare" || x.operation === "search" || x.operation === "save") {
    verify(s, x.stamp);
    const result = runSearch(s, x.filters, cancel);
    if (x.operation === "compare") {
      ensure(
        new Set(x.choices).size === x.choices.length &&
          x.choices.every((id) => result.plans.some((p) => p.choice === id)),
        409,
      );
      return { head, result };
    }
    if (x.operation === "search") return { head, result };
    const plan = result.plans.find((p) => p.choice === x.choice);
    ensure(
      plan &&
        fingerprint(x.selection) ===
          fingerprint(plan.assignments.map(({ id, count }) => ({ id, count }))),
      409,
    );
    return await append(
      snapshot.parse({
        policy: 1,
        state: "reviewed",
        scope: s.scope,
        graph: s.graph,
        revision: head + 1,
        recipe: s.recipe,
        asOf: s.asOf,
        stamp: s.stamp,
        settings: x.filters,
        selection: x.selection,
        decision: plan,
        search: result.coverage,
      }),
    );
  }
  ensure(row && row.lifecycle === "reviewed" && row.digest === fingerprint(row.body), 409);
  const saved = snapshot.parse(row.body);
  if (op === "archive")
    return await append({ ...saved, revision: head + 1, state: "archived", asOf: s.asOf });
  const current = await context(c, { id: x.id, recipe: saved.recipe }, op === "refresh");
  if (op === "refresh") return { head, source: current, changed: current.stamp !== saved.stamp };
  verify(current, saved.stamp);
  const parts = saved.selection.map((p) => {
    const candidate = current.options.find((o) => o.id === p.id);
    ensure(candidate, 409);
    return { candidate, count: p.count };
  });
  const plan = evaluate(current.graph, parts, current.scope, current.asOf);
  if (op === "draft") return { head, threads: await inquire(c, current, parts, row.digest) };
  const previous =
    prior?.body?.stamp === current.stamp && prior.digest === fingerprint(prior.body)
      ? snapshot.parse(prior.body)
      : null;
  const diff = previous
    ? {
        revision: previous.revision,
        state: "superseded",
        assignmentsChanged: fingerprint(previous.selection) !== fingerprint(saved.selection),
        units: saved.selection
          .map((a) => ({
            id: a.id,
            current: a.count,
            previous: previous.selection.find((p) => p.id === a.id)?.count ?? 0,
          }))
          .concat(
            previous.selection
              .filter((p) => !saved.selection.some((a) => a.id === p.id))
              .map((p) => ({ id: p.id, current: 0, previous: p.count })),
          ),
        settingsChanged: fingerprint(previous.settings) !== fingerprint(saved.settings),
      }
    : null;
  if (op === "export")
    await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Coalition export')", [
      c.org,
      c.uid,
    ]);
  return {
    head,
    current: {
      nonbinding: true,
      digest: row.digest,
      policy: saved.policy,
      graph: current.graph,
      selection: saved.selection,
      settings: saved.settings,
      coverage: saved.search,
      plan,
      asOf: current.asOf,
      savedAt: saved.asOf,
      diff,
    },
  };
}
type Outcome = Awaited<ReturnType<typeof operate>>;
export type Response = {
  head: number;
  threads?: string[];
  digest?: string;
  changed?: boolean;
  archived?: boolean;
  source?: Source;
  result?: ReturnType<typeof runSearch>;
  current?: Extract<Outcome, { current: unknown }>["current"];
};
export async function plans(...args: Parameters<typeof operate>): Promise<Response> {
  return operate(...args);
}
