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
  operation: z.enum(["open", "run", "save", "view", "approve", "cancel", "draft"]),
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
  let latest = h.latest;
  const versions = h.versions;
  if (op !== "open" && op !== "view" && op !== "run") {
    ensure(q.request && q.revision !== undefined, 422);
    const body = snapshot.parse({
      action: op,
      parent: q.revision,
      config,
      selected,
      simulation: x.ref.simulation,
      threads,
      choice: op === "approve" || op === "draft" ? choice : undefined,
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
