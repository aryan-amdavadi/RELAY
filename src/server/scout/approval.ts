import { logEvent } from "./events";
import { z } from "zod";
import { build, options } from "../../domain/scout/builder";
import { preview } from "../../domain/scout/disclosure";
import { localDay } from "../../domain/coalition/decompose";
import { eligible, purposeAllowed } from "../../domain/scout/planning";
import { ref } from "../../domain/matching/contracts";
import { fingerprint } from "../intelligence/dna";
import { ensure, type Context } from "../services/access";
import { live, type Live } from "./live";
import { type Thread, key, lock, snapshot, type Snapshot } from "./core";
export const approval = key.extend({ digest: ref, explicit: z.literal(true) });
export const edits = key.extend({ settings: options });
import type { questions } from "../../domain/pricing/questions";
export async function revise(
  c: Context,
  r: Thread,
  l: Live,
  raw: unknown,
  follow = false,
  prompts: Record<string, string> = {},
  commercial?: ReturnType<typeof questions>,
  binding?: import("../../domain/coalition/brief").Binding,
) {
  const settings = options.parse(raw);
  ensure(settings.purpose === "RESPONSE_FOLLOW_UP" ? follow : !follow, 422);
  ensure(!settings.due || settings.due >= l.t.asOf.slice(0, 10), 422);
  ensure(
    l.recipient === r.recipient && l.profile === r.profile && l.row.publication === r.publication,
    409,
  );
  ensure(purposeAllowed(settings.purpose, l.row.outcome, l.row.open), 422);
  const plan = build(
    {
      id: r.id,
      org: c.org,
      recipient: l.recipient,
      target: l.x,
      revision: r.revision,
      publication: l.row.publication,
      created: l.t.asOf,
      approval: crypto.randomUUID(),
    },
    settings,
    l.b,
    l.row.checks,
    l.row.outcome,
  );
  ensure(
    Object.keys(settings.edits).every((k) => plan.asks.some((a) => a.id === k)),
    422,
  );
  const visible = preview(plan, l.b, l.row.checks, l.row.name);
  if (binding) {
    const b = binding.brief;
    ensure(
      r.scope === binding.scope &&
        eligible(
          l.rules,
          { ...l.b, quantity: b.quantity, unit: b.unit },
          l.intent.fields.category.value,
          l.t.asOf,
        ),
      403,
    );
    visible.coalition = b;
    visible.fields = {
      product: b.product,
      unit: b.unit,
      quantity: b.quantity,
      currency: l.b.currency,
      packSize: undefined,
      destinations: [b.location],
    };
    const prompts = [
      "Can you meet this exact process, yield, quality, format and quantity at the stated site?",
      "Can you meet these transfer, custody and calendar requirements? Include inbound charges separately for each incoming lot.",
      "Does your scoped quote include all mandatory work and outbound charges, excluding separately declared inbound transfers?",
    ];
    if (binding.clarify)
      prompts.push(
        "Can you confirm available capacity, working dates and lead time for this lot?",
        "Can you document material equivalence, process compatibility, tolerances and required certification?",
      );
    plan.asks = prompts.map((prompt, i) => ({
      id: "task_" + i,
      ids: ["task"],
      category: ["specification", "transfer", "cost", "capacity", "specification"][i],
      prompt,
      supplier: l.row.ref,
      reason: ["TASK_SCOPE"],
      reference: ["task"],
      kind: "BOOLEAN",
      priority: i + 1,
      required: true,
      source: "RULES_V1",
      status: "OPEN",
    }));
    visible.questions = plan.asks.map(({ id, category, prompt, kind, required }) => ({
      id,
      category,
      prompt,
      kind,
      required,
    }));
    plan.open = plan.covered = plan.asks.length;
    plan.matrix = plan.asks.map((a) => ({
      id: a.id,
      status: "COVERED",
      question: a.id,
      reason: a.reason[0],
    }));
    visible.commercial = [
      "all mandatory charges",
      "separate inbound cost per lot",
      "validity",
      "production and transit days",
    ];
  } else if (commercial) {
    ensure(follow && commercial.length > 0 && commercial.length <= 24, 422);
    plan.asks = commercial.map((q, i) => ({
      id: "commercial_" + i,
      ids: [q.source],
      category: "commercial",
      prompt: q.prompt,
      supplier: l.row.ref,
      reason: [q.code],
      reference: [q.source],
      kind: q.money ? "MONEY" : "TEXT",
      priority: i + 1,
      required: true,
      source: "RULES_V1",
      status: "OPEN",
    }));
    visible.questions = plan.asks.map(({ id, category, prompt, kind, required }) => ({
      id,
      category,
      prompt,
      kind,
      required,
    }));
    plan.open = plan.covered = plan.asks.length;
    plan.matrix = plan.asks.map((a) => ({
      id: a.ids[0] + " · " + a.id,
      status: "COVERED",
      question: a.id,
      reason: a.reason[0],
    }));
    visible.fields = {
      product: visible.fields.product,
      quantity: visible.fields.quantity,
      unit: visible.fields.unit,
      currency: visible.fields.currency,
      packSize: visible.fields.packSize,
      ...(visible.fields.destinations ? { destinations: visible.fields.destinations } : {}),
    };
    visible.commercial = [];
  } else if (follow) {
    ensure(visible.questions.length, 422);
    for (const q of visible.questions) if (prompts[q.id]) q.prompt = prompts[q.id] + " " + q.prompt;
  }
  const dna: Snapshot = {
    ...(binding ? { binding } : {}),
    plan,
    visible,
    response: r.response,
    preference: l.preference,
  };
  const digest = fingerprint(dna);
  await c.db.query(
    "insert into inquiry_revision(inquiry,revision,actor,dna,digest,disclosure) values($1,$2,$3,$4,$5,$6)",
    [r.id, r.revision, c.uid, dna, digest, fingerprint(visible)],
  );
  await logEvent(
    c,
    r,
    "buyer",
    follow ? "FOLLOW_UP_DRAFT" : r.revision === 1 ? "CREATED" : "REVISED",
    "buyer",
  );
  return { id: r.id, version: r.version, digest, ...dna };
}
export async function edit(c: Context, raw: unknown, now = new Date()) {
  const x = edits.parse(raw),
    r = await lock(c, x.id, "buyer", x.version);
  ensure(r.scope === "whole" && ["DRAFT", "APPROVED"].includes(r.state) && !r.sent, 409);
  const l = await live(c, r.target, now);
  await c.db.query(
    "update inquiry set version=version+1,revision=revision+1,state='DRAFT',updated=now() where id=$1",
    [r.id],
  );
  return revise(c, { ...r, revision: r.revision + 1, version: r.version + 1 }, l, x.settings);
}
export async function current(c: Context, r: Thread, digest: string, now: Date) {
  const s = await snapshot(c, r),
    l = await live(c, r.target, now),
    p = s.dna.plan;
  ensure(
    l.profile === r.profile &&
      s.digest === digest &&
      fingerprint(p.target) === fingerprint(l.x) &&
      r.response === s.dna.response &&
      l.preference === s.dna.preference,
    409,
  );
  if (r.scope !== "whole") {
    const b = s.dna.binding;
    const { rows } = await c.db.query(
      "select digest,lifecycle from coalition_plan where org=$1 and brief=$2 and number=$3 order by revision desc limit 1",
      [c.org, r.brief, r.number],
    );
    ensure(
      b &&
        b.scope === r.scope &&
        b.brief.day === localDay(l.t.asOf, l.t.timeZone) &&
        rows[0]?.digest === b.digest &&
        rows[0].lifecycle === "reviewed" &&
        eligible(
          l.rules,
          { ...l.b, quantity: b.brief.quantity, unit: b.brief.unit },
          l.intent.fields.category.value,
          l.t.asOf,
        ),
      409,
    );
  }
  ensure(!p.settings.due || p.settings.due >= l.t.asOf.slice(0, 10), 409);
  return s;
}
export async function approve(c: Context, raw: unknown, now = new Date()) {
  const x = approval.parse(raw),
    r = await lock(c, x.id, "buyer", x.version);
  ensure(r.state === "DRAFT", 409);
  const s = await current(c, r, x.digest, now);
  await c.db.query(
    "insert into inquiry_approval(id,inquiry,revision,actor,digest,disclosure,recipient,channel) values($1,$2,$3,$4,$5,$6,$7,$8)",
    [
      s.dna.plan.approval,
      r.id,
      r.revision,
      c.uid,
      s.digest,
      s.disclosure,
      r.recipient,
      s.dna.plan.channel,
    ],
  );
  await c.db.query("update inquiry set state='APPROVED',version=version+1,updated=now() where id=$1", [
    r.id,
  ]);
  await logEvent(c, r, "buyer", "APPROVED", "buyer");
  return { ...x, version: x.version + 1 };
}
