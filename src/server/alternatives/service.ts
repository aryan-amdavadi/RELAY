import "server-only";
import { inquire } from "../coalition/inquiries";
import { z } from "zod";
import { settings, hash, reference } from "../../domain/alternatives/contracts";
import { find } from "../../domain/alternatives/find";
import { discover } from "../../domain/alternatives/supply";
import { authorized } from "../../domain/alternatives/approval";
import { study } from "./source";
import { history, snapshot } from "./history";
import { ensure, type Context } from "../services/access";
import { resolve } from "../simulation/source";
import { fingerprint } from "../intelligence/dna";
export const command = z.strictObject({
  source: reference,
  operation: z.enum(["open", "run", "save", "view", "approve", "cancel", "draft", "export", "handoff"]),
  config: settings.optional(),
  stamp: hash.optional(),
  request: z.uuid().optional(),
  revision: z.int().nonnegative().optional(),
  selected: z.array(hash).max(3).default([]),
  choice: hash.optional(),
  explicit: z.literal(true).optional(),
});
export async function alternatives(c: Context, raw: unknown, abort = () => false) {
  const q = command.parse(raw),
    op = q.operation;
  const edit = !["open", "view"].includes(op);
  const start = performance.now(),
    stop = () => abort() || performance.now() - start > 8000;
  const x = await study(c, q.source, edit),
    s = x.input,
    stamp = s.stamp;
  ensure(!stop() && (op === "open" || stamp === q.stamp), 409);
  const h = await history(c, x);
  const saved = op === "view" ? h.read(q.revision ?? 0) : undefined;
  const config = saved?.config ?? settings.parse(q.config ?? {});
  const selected = saved?.selected ?? q.selected;
  const result =
    op === "open" || op === "cancel" || saved?.action === "cancel"
      ? null
      : find(s, config, fingerprint, stop);
  const report = result?.report ?? null;
  const signature = fingerprint([stamp, config, report]);
  if (saved) ensure(saved.signature === signature, 409);
  ensure(!stop() && report?.scope.termination !== "CANCELLED", 409);
  ensure(
    new Set(selected).size === selected.length &&
      selected.every((k) => report?.rows.some((r) => r.key === k)),
    422,
  );
  const choice = saved?.choice ?? q.choice;
  const item = report?.rows.find((r) => r.key === choice);
  if (op === "approve") {
    ensure(q.explicit && item?.status === "APPROVAL" && q.revision && q.revision > 0, 422);
    const parent = h.read(q.revision);
    ensure(
      parent.signature === signature && parent.selected.includes(item.key) && parent.action === "save",
      409,
    );
  }
  const again = await resolve(c, x.current.ref, edit);
  ensure(again.stamp === x.current.stamp && !stop(), 409);
  let threads: string[] = [];
  if (op === "draft") {
    ensure(q.explicit && item && item.status !== "FEASIBLE" && result && q.choice, 422);
    const candidate = result.choices.get(q.choice);
    ensure(candidate && candidate.parts.length <= 5, 422);
    threads = await inquire(c, again.src, candidate.parts, fingerprint([c.uid, stamp, q.choice]), true);
  }
  if (op === "handoff") ensure(q.explicit && item?.status === "FEASIBLE" && item.dimensions, 422);
  const handoff =
    (op === "handoff" || saved?.action === "handoff") && item?.status === "FEASIBLE"
      ? {
          state: "Advisory draft only",
          proposal: item.change,
          plan: x.ref.head,
          simulation: x.ref.simulation,
          key: item.key,
          scope: stamp,
          assignments: item.sources,
          notice: "Reopen planning and review this allocation. No commitments or capacity holds.",
        }
      : null;
  if (op === "export")
    await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Alternative export')", [
      c.org,
      c.uid,
    ]);
  const name = (id: string) => s.options.find((o) => o.supplier === id)?.name;
  const record =
    op === "export" && report
      ? {
          schema: 1,
          report,
          selected,
          config: {
            ...config,
            preferred: config.preferred ? name(config.preferred) : undefined,
            exclude: config.exclude.map(name),
          },
          asOf: s.asOf,
          source: {
            plan: x.ref.head,
            simulation: x.ref.simulation,
            scope: stamp,
            revision: s.graph.revision,
            quantity: s.graph.quantity,
            unit: s.graph.unit,
            currency: s.graph.currency,
            day: s.day,
            zone: s.zone,
            cases: s.cases,
          },
          notice: "Advisory review only. No capacity reserved.",
        }
      : null;
  let latest = h.latest;
  const versions = h.versions;
  if (op !== "open" && op !== "view" && op !== "run" && op !== "export") {
    ensure(q.request && q.revision !== undefined, 422);
    const body = snapshot.parse({
      action: op,
      parent: q.revision,
      config,
      selected,
      simulation: x.ref.simulation,
      threads,
      choice: op === "approve" || op === "draft" || op === "handoff" ? choice : undefined,
      signature,
      results: report?.rows.map(({ key, status, score }) => ({ key, status, score })) ?? [],
    });
    latest = await h.append(q.request, body, stop);
    if (latest > h.latest) versions.unshift({ revision: latest, action: body.action });
  }
  const grant =
    saved?.action === "approve" && choice
      ? { actor: c.uid, revision: saved.parent, key: choice, stamp }
      : undefined;
  const approved =
    op === "approve"
      ? choice
      : grant &&
          item &&
          authorized(grant, { actor: c.uid, revision: saved!.parent, key: item.key, stamp })
        ? item.key
        : null;
  const pool = discover(s, settings.parse({}));
  const suppliers = [
    ...new Map(pool.map((o) => [o.supplier, { id: o.supplier, name: o.name }])).values(),
  ];
  ensure(!stop(), 409);
  return {
    threads,
    handoff,
    record,
    source: x.ref,
    simulations: x.history,
    stamp,
    config,
    selected,
    approved,
    report,
    latest,
    versions,
    suppliers,
    summary: {
      revision: s.graph.revision,
      quantity: s.graph.quantity,
      unit: s.graph.unit,
      currency: s.graph.currency,
      budget: s.graph.budget,
      operator: s.graph.operator,
      deadline: s.graph.deadline,
      strict: s.graph.strict,
      day: s.day,
      zone: s.zone,
      search: x.current.search,
      tasks: s.graph.tasks.map(({ id, process, spec, location }) => ({ id, process, spec, location })),
      cases: s.cases,
      participants: s.parts.map((p) => ({
        name: p.candidate.name,
        task: p.candidate.task,
        count: p.count,
      })),
    },
  };
}
export type View = Awaited<ReturnType<typeof alternatives>>;
