import { z } from "zod";
import { ensure, type Context } from "../services/access";
import { detail, item, joins, buyerScope } from "./inbox";
import { latest, evidence } from "./evaluate";
import { lock, snapshot } from "./core";
import { resolution } from "../../domain/scout/resolution";
import { contradictions } from "../../domain/scout/contradictions";
import { timeline } from "./events";
export async function view(c: Context, raw: unknown) {
  const x = item.parse(raw),
    d = await detail(c, x);
  const r = await lock(c, x.id, x.side);
  const [last, previous] = await latest(c, r);
  const current = last && r.active ? last : null;
  const v = current ? (await snapshot(c, r, current.revision)).dna.visible : d.visible;
  const analysis = current
    ? resolution(v, current.payload, new Date().toISOString().slice(0, 10))
    : null;
  const issues = current
    ? contradictions(
        current.payload,
        [],
        previous?.payload,
        current.created.toISOString(),
        v.fields.quantity,
      )
    : [];
  const earlier =
    r.sent > 1
      ? (await evidence(c, r))
          .filter((e) => e.revision < r.sent)
          .map((e) => ({
            number: e.number,
            revision: e.revision,
            payload: e.payload,
            questions: e.visible.questions,
          }))
      : [];
  return { ...d, earlier, current, analysis, issues, history: await timeline(c, x) };
}

import type { Submitted } from "./evaluate";
import type { Snapshot } from "./core";
import { fingerprint } from "../intelligence/dna";
import { limits } from "../../domain/scout/lifecycle";

export async function compare(c: Context, raw: unknown) {
  const ids = z.array(z.uuid()).min(2).max(3).parse(raw);
  ensure(new Set(ids).size === ids.length, 422);
  // One authorized snapshot for every column. Never include pending buyer edits,
  // private supplier drafts, other conversations or their participant identifiers.
  const { rows } = await c.db.query<
    Submitted & {
      thread: string;
      brief: string;
      confirmed: number;
      sent: number;
      response: number;
      dna: Snapshot;
      digest: string;
      previous?: Submitted["payload"];
    }
  >(
    `select i.id thread,i.brief,i.number confirmed,i.sent,i.response,
    v.dna,v.digest,a.id,a.number,a.revision,a.created,a.payload,prev.payload previous
    ${joins}
    join inquiry_delivery d on d.inquiry=i.id and d.revision<=i.sent
    join inquiry_revision v on v.inquiry=d.inquiry and v.revision=d.revision
    join lateral (select id,number,revision,created,payload from inquiry_response
      where inquiry=i.id and revision=d.revision order by number desc limit 1) a on true
    left join inquiry_response prev on prev.inquiry=i.id and prev.number=a.number-1
    where ${buyerScope} and i.scope='whole' and i.id=any($3::text[]) and i.active
    and not exists(select 1 from inquiry_event e where e.inquiry=i.id and e.kind='WITHDRAWN'
      and e.body->>'response'=a.number::text)
    order by i.id,a.revision desc limit $4`,
    [c.org, c.uid, ids, (1 + limits.followups) * ids.length],
  );
  const date = new Date().toISOString().slice(0, 10);
  return ids.map((id) => {
    const [now, ...prior] = rows.filter((a) => a.thread === id);
    ensure(
      now &&
        now.response === now.number &&
        now.sent === now.revision &&
        now.brief === rows[0].brief &&
        now.confirmed === rows[0].confirmed,
      409,
    );
    for (const row of [now, ...prior])
      ensure(
        row.dna.visible.reference === id &&
          row.dna.visible.revision === row.revision &&
          row.dna.plan.org === c.org &&
          fingerprint(row.dna) === row.digest,
        409,
      );
    const {
      payload,
      created,
      number,
      revision,
      dna: { visible },
    } = now;
    return {
      id,
      visible,
      current: { id: now.id, payload, created, number, revision },
      issues: contradictions(payload, [], now.previous, created.toISOString(), visible.fields.quantity),
      analysis: resolution(visible, payload, date),
      earlier: prior.map((p) => ({
        number: p.number,
        revision: p.revision,
        payload: p.payload,
        questions: p.dna.visible.questions,
      })),
      baseline: now.dna.plan.matrix,
    };
  });
}

export async function activity(c: Context, anchor: string, page: number) {
  const r = await lock(c, anchor, "buyer");
  const offset = z.int().min(0).max(10000).parse(page) * 20;
  const { rows } = await c.db.query<{
    id: string;
    name: string;
    created: Date;
    kind: string;
    revision: number;
  }>(
    `select i.id,v.dna->'visible'->>'recipient' as name,e.created,e.kind,e.revision
    from inquiry i join inquiry_event e on e.inquiry=i.id
    join inquiry_revision v on v.inquiry=i.id and v.revision=e.revision
    where i.org=$1 and i.brief=$2 and i.number=$3 and i.campaign=$4
    and e.audience in ('both','buyer') order by e.created desc,e.id limit 21 offset $5`,
    [c.org, r.brief, r.number, r.campaign, offset],
  );
  return {
    anchor,
    page,
    name: r.campaign,
    number: r.number,
    events: rows.slice(0, 20),
    more: rows.length > 20,
  };
}
