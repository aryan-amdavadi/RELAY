import type { Option } from "../../domain/coalition/model";
import { response } from "../../domain/scout/answers";
import { inScope } from "../../domain/scout/resolution";
import { sourceTerms } from "../../domain/pricing/source";
import { timing } from "../../domain/pricing/assess";
import { ensure, type Context } from "../services/access";
import { fingerprint } from "../intelligence/dna";
import { publicRef } from "../matching/sources";
import type { Snapshot } from "../scout/core";
export const taskScope = (o: Option, count: number, digest: string) =>
  fingerprint([o.scope, o.id, o.publication, count, digest]);
export async function reconcile(c: Context, id: string, number: number, options: Option[], now: string) {
  const { rows } = await c.db.query(
    `select i.id,i.recipient,i.profile,i.publication,i.scope,i.state,i.sent,i.active,i.response,v.dna,v.digest,v.disclosure,a.id source,a.payload
from inquiry i join inquiry_revision v on v.inquiry=i.id and v.revision=i.sent
join inquiry_delivery d on d.inquiry=i.id and d.recipient=i.recipient and d.revision=i.sent and d.status='DELIVERED'
left join inquiry_response a on a.inquiry=i.id and a.revision=i.sent and a.number=i.response
where i.org=$1 and i.brief=$2 and i.number=$3 and i.scope<>'whole' and i.sent>0
order by d.created desc,i.id limit 501 for share of i nowait`,
    [c.org, id, number],
  );
  ensure(rows.length <= 500, 422);
  const seen = new Set<string>();
  for (const r of rows) {
    const { binding: b, visible: v, plan: p } = r.dna as Snapshot;
    ensure(
      b &&
        b.scope === r.scope &&
        p.id === r.id &&
        p.org === c.org &&
        p.recipient === r.recipient &&
        p.publication === r.publication &&
        p.target.id === id &&
        p.target.revision === number &&
        p.revision === r.sent &&
        v.reference === r.id &&
        v.revision === r.sent &&
        fingerprint(r.dna) === r.digest &&
        fingerprint(v) === r.disclosure,
      409,
    );
    const o = options.find((x) => x.id === b.option && x.supplier === publicRef(r.profile));
    if (!o || seen.has(o.id) || taskScope(o, b.brief.quantity, b.digest) !== r.scope) continue;
    seen.add(o.id);
    if (["DECLINED", "CLOSED", "CANCELLED"].includes(r.state) || (!r.active && r.response)) {
      o.participation = r.state === "DECLINED" ? "declined" : "withdrawn";
      o.active = false;
      continue;
    }
    o.participation = "requested";
    if (!r.active) continue;
    const a = response.parse(r.payload);
    ensure(inScope(v, a) && v.fields.quantity === b.brief.quantity, 409);
    o.source = r.source + "." + r.response;
    o.quantity = b.brief.quantity;
    o.participation = "declared";
    const q = a.quote;
    if (
      (a.validThrough && a.validThrough < now.slice(0, 10)) ||
      (q &&
        !Number.isFinite(
          Date.parse(
            timing({ terms: sourceTerms(q), now, responseEnd: a.validThrough, expiry: q.validUntil }),
          ),
        ))
    ) {
      o.fresh = false;
      continue;
    }
    o.conditional ||=
      !!a.limitations ||
      !v.questions.every((k) =>
        a.answers.some(
          (x) =>
            x.id === k.id && x.state === "CONFIRMED_BY_SUPPLIER" && x.value === "yes" && !x.condition,
        ),
      );
    const t = a.declaration;
    if (t) {
      t.minimum = Math.max(t.minimum ?? 0, o.terms.minimum ?? 0) || null;
      t.maximum = Math.min(t.maximum ?? Infinity, o.terms.maximum ?? Infinity);
      if (!Number.isFinite(t.maximum)) t.maximum = null;
      if (a.answers.some((x) => x.state === "UNSUPPORTED" || x.value === "no")) t.fits = false;
      o.terms = t;
    }
    o.quote = q ?? null;
    o.validThrough = a.validThrough;
  }
}
