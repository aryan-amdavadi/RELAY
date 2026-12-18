import "server-only";
import { z } from "zod";
import { digest, source, policy } from "../../domain/negotiation/contracts";
import { answer, record } from "../../domain/negotiation/rounds";
import { negotiate } from "../../domain/negotiation/negotiate";
import { fingerprint } from "../intelligence/dna";
import { ensure, type Context } from "../services/access";
import { context } from "./alternatives";
import { draft } from "../../domain/negotiation/draft";
import { history } from "./history";
export const command = z.strictObject({
  operation: z.enum([
    "open",
    "run",
    "view",
    "save",
    "response",
    "approval",
    "cancel",
    "close",
    "export",
    "handoff",
    "preview",
    "draft",
  ]),
  source,
  proof: digest.optional(),
  stamp: digest.optional(),
  session: z.uuid().optional(),
  request: z.uuid().optional(),
  revision: z.int().min(0).max(100).optional(),
  selected: z.array(digest).max(3).default([]),
  choice: digest.optional(),
  answer: answer.optional(),
  explicit: z.literal(true).optional(),
  config: policy.optional(),
});
export async function negotiation(c: Context, raw: unknown, abort = () => false) {
  const q = command.parse(raw),
    op = q.operation,
    start = performance.now(),
    stop = () => abort() || performance.now() - start > 12000;
  const x = await context(c, q.source),
    { ref, stamp, pool, focus } = x;
  ensure(!stop() && (op === "open" || (stamp === q.stamp && q.session)), 409);
  const { rows } = await c.db.query(
    "select session,max(created) as updated from negotiation_run where org=$1 and actor=$2 and brief=$3 and inquiry=$4 and stamp=$5 group by session order by updated desc limit 20",
    [c.org, c.uid, ref.brief, ref.inquiry, stamp],
  );
  const sessions = rows.map((r) => String(r.session));
  const session = q.session ?? sessions[0] ?? crypto.randomUUID();
  const h = await history(c, x, session);
  const saved = op === "view" ? h.entries[(q.revision ?? 0) - 1] : undefined;
  ensure(op !== "view" || saved, 404);
  const config = saved?.config ?? policy.parse(q.config ?? {}),
    selected = saved?.selected ?? q.selected;
  const prior = saved?.parent ?? q.revision ?? h.latest;
  if (op === "preview" || op === "export") ensure(prior === h.latest, 409);
  if (op === "cancel") ensure(!selected.length && !q.choice && !config.allow.length, 422);
  const write = !["open", "run", "view", "preview", "export"].includes(op);
  if (write)
    ensure(q.request && q.revision !== undefined && (prior === h.latest || prior === h.latest - 1), 409);
  const analyze = (end: number) =>
    negotiate(
      {
        input: focus.input,
        capacity: focus.declaredCapacity,
        others: pool.entries.filter((r) => r !== focus).map((r) => r.input),
        previous: focus.previousInput,
        stamp,
        entries: h.entries.slice(0, end),
        finder: x.finder,
      },
      config,
      fingerprint,
      stop,
    );
  let report = analyze(write || saved ? prior : h.latest);
  const signature = fingerprint([stamp, config, report]);
  ensure(!stop() && report.scope.termination !== "CANCELLED", 409);
  if (saved) ensure(saved.signature === signature, 409);
  const choice = saved?.choice ?? q.choice,
    item = report.rows.find((r) => r.key === choice);
  ensure(
    new Set(selected).size === selected.length &&
      selected.every((k) => report.rows.some((r) => r.key === k)),
    422,
  );
  if (choice) ensure(item, 422);
  ensure((op === "response") === !!q.answer, 422);
  const parent = h.entries[prior - 1];
  if (op === "approval")
    ensure(
      q.explicit &&
        item?.status === "APPROVAL" &&
        !item.missing.length &&
        parent?.action === "save" &&
        parent.signature === signature &&
        parent.selected.includes(item.key),
      422,
    );
  if (op === "response")
    ensure(
      q.explicit &&
        item &&
        parent?.selected.includes(item.key) &&
        parent.signature === signature &&
        report.history.rounds < config.rounds &&
        !report.history.closed,
      422,
    );
  if (op === "close") ensure(q.explicit, 422);
  const approved =
    parent?.action === "approval" && parent.signature === signature ? parent.choice : undefined;
  let preview: { text: string; proof: string } | null = null;
  if (op === "preview" || op === "draft" || saved?.action === "draft") {
    ensure(
      selected.length > 0 &&
        (selected.length === 1 || selected.every((k) => report.packages.set.includes(k))) &&
        !report.history.closed,
      422,
    );
    const text = draft(report, selected, approved);
    const proof = fingerprint([session, c.uid, prior, signature, selected, text]);
    if (op === "draft") ensure(q.explicit && q.proof === proof, 422);
    if (saved) ensure(saved.preview === proof, 409);
    preview = { text, proof };
  }
  const eligible =
    item &&
    (item.status === "FEASIBLE" ||
      (item.status === "APPROVAL" && approved === item.key && !item.missing.length));
  if (op === "handoff")
    ensure(q.explicit && eligible && selected.includes(item!.key) && !report.history.closed, 422);
  const handoff =
    (op === "handoff" || saved?.action === "handoff") && eligible
      ? {
          label: "Advisory commercial review only",
          binding: false,
          source: ref,
          stamp,
          proposal: item!.change,
          estimated: item!.cost,
          approved: approved === item!.key,
          notice: "Confirm every term independently. No order or capacity hold.",
        }
      : null;
  if (op === "export")
    await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Negotiation export')", [
      c.org,
      c.uid,
    ]);
  const internal =
    op === "export"
      ? {
          label: "Private buyer strategy · never forward",
          schema: 1,
          source: ref,
          selected,
          config,
          report,
          history: h.versions.map((v, i) => ({
            ...v,
            config: h.entries[i].config,
            proposal: h.entries[i].proposal,
            response: h.entries[i].answer,
            selected: h.entries[i].selected,
          })),
        }
      : null;
  let latest = h.latest;
  if (write) {
    const body = record.parse({
      schema: 1,
      action: op,
      preview: preview?.proof,
      config,
      parent: prior,
      selected,
      source: ref,
      choice,
      proposal: item?.change,
      answer: q.answer,
      signature,
      results: report.rows.map(({ key, status, score }) => ({ key, status, score })),
      conceded: op === "response" ? item!.plan.steps.length : 0,
    });
    latest = await h.append(q.request!, body, stop);
    if (latest > h.latest) {
      h.entries.push(body);
      h.versions.push({ revision: latest, action: body.action, created: new Date().toISOString() });
    }
  }
  if (["response", "close"].includes(saved?.action ?? op)) report = analyze(prior + 1);
  const fresh = await context(c, q.source);
  ensure(!stop() && fresh.stamp === stamp, 409);
  return {
    session,
    stamp,
    latest,
    sessions,
    internal,
    handoff,
    preview,
    versions: h.versions,
    ref,
    config,
    selected,
    report,
    action: saved?.action ?? op,
    choice,
    plan: x.plan,
    simulations: x.simulations,
    alternatives: x.versions,
    name: focus.name,
    sourceLimit: pool.truncated,
    offers: pool.entries.map((a) => ({
      name: a.name,
      ref: {
        brief: ref.brief,
        inquiry: a.source.inquiry,
        number: a.source.number,
        revision: a.source.revision,
      },
    })),
  };
}
export type View = Awaited<ReturnType<typeof negotiation>>;
