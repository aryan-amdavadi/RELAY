import "server-only";
import { z } from "zod";
import { policy, eligible } from "../../domain/scout/planning";
import { preferences } from "../services/settings";
import { calculate } from "../../domain/pricing/calculate";
import { offer, versions } from "../../domain/pricing/contracts";
import { sourceTerms } from "../../domain/pricing/source";
import { response } from "../../domain/scout/answers";
import { recheck } from "../../domain/scout/recheck";
import { ensure, type Context } from "../services/access";
import { resource } from "../services/authorization";
import { confirmed, resolve, type Row } from "../matching/sources";
import { candidate, demand } from "../matching/map";
import { fingerprint } from "../intelligence/dna";
import type { Snapshot } from "../scout/core";
import type { Submitted } from "../scout/evaluate";
export const selection = z.strictObject({
  brief: z.uuid(),
  ids: z.array(z.uuid()).min(1).max(3).optional(),
  selected: z.array(z.string().min(1).max(80)).max(20).default([]),
});
export const cap = 50;
type RecordRow = Row &
  Submitted & {
    thread: string;
    revision: number;
    version: number;
    lockVersion: number;
    recipient: string;
    dna: Snapshot;
    digest: string;
    disclosure: string;
    prior: unknown;
    priorCreated: Date;
    settings: unknown;
    settingsVersion: number;
    state: string;
    deadline: Date | null;
  };
export const selectSQL = `select i.id thread,i.version "lockVersion",i.profile,i.recipient,i.state,i.deadline,catalog.*,v.dna,v.digest,v.disclosure,a.id,a.number,a.revision,a.created,a.payload,prev.created "priorCreated",prev.payload prior
from inquiry i join requirement r on r.org=i.org and r.id=i.brief
join inquiry_delivery d on d.inquiry=i.id and d.recipient=i.recipient and d.revision=i.sent
join inquiry_revision v on v.inquiry=i.id and v.revision=d.revision
join inquiry_response a on a.inquiry=i.id and a.revision=i.sent and a.number=i.response
left join inquiry_response prev on prev.inquiry=i.id and prev.number=a.number-1 and prev.revision=a.revision and not exists(select 1 from inquiry_event e where e.inquiry=i.id and e.kind='WITHDRAWN' and e.body->>'response'=prev.number::text)
join lateral (
select pp.id publication,pp.version,pp.schema,pp."publicView" as view,f.settings,f.version "settingsVersion"
from supplier s
join passport pp on pp.org=s.org and pp.profile=s.id and pp.version=s.published
join scout_settings f on f.org=s.org
where s.id=i.profile and s.org=i.recipient and s.managed and s.lifecycle='PUBLISHED'
and s."optIn" and not s.private and s.published=i.publication
for share of s,pp,f nowait
) catalog on true
where i.scope='whole' and i.org=$1 and (r.creator=$2 or not r.private) and i.brief=$3 and i.number=$4 and i.active and not i.blocked
and i.state not in ('CANCELLED','DECLINED','CLOSED') and a.payload->'quote' is not null
and ($7::text is null or i.id>$7) and ($5::text[] is null or i.id=any($5)) order by i.id limit $6 for share of i,a,v nowait`;
export async function project(c: Context, raw: unknown, clock = () => new Date()) {
  const x = selection.parse(raw),
    r = await resource(c, x.brief);
  const { intent, dna } = await confirmed(c, x.brief, r.revision, r.version, false);
  const b = demand(intent);
  const zone = String((await preferences(c)).zone);
  const records: RecordRow[] = [];
  let cursor: string | null = null;
  const instant = clock().toISOString();
  do {
    const batch: { rows: RecordRow[] } = await c.db
      .query<RecordRow>(selectSQL, [c.org, c.uid, x.brief, r.revision, x.ids ?? null, cap + 1, cursor])
      .catch((error: unknown) => {
        if (error && typeof error === "object" && "code" in error && error.code === "55P03")
          ensure(false, 409);
        throw error;
      });
    for (const row of batch.rows)
      if (eligible(policy.parse(row.settings), b, intent.fields.category.value, instant))
        records.push(row);
    if (batch.rows.length <= cap) break;
    cursor = batch.rows[batch.rows.length - 1].thread;
  } while (records.length <= cap);
  const rows = records;
  if (x.ids) ensure(rows.length === x.ids.length && new Set(x.ids).size === x.ids.length, 404);
  const now = clock().toISOString(),
    t = { asOf: now, timeZone: zone };
  const scope = fingerprint([c.org, x.brief, r.revision, dna, b, zone]);
  const entries = rows.slice(0, cap).map((a) => {
    const v = a.dna.visible,
      p = a.dna.plan;
    ensure(
      a.digest === fingerprint(a.dna) &&
        a.disclosure === fingerprint(v) &&
        p.org === c.org &&
        p.recipient === a.recipient &&
        p.id === a.thread &&
        p.revision === a.revision &&
        p.publication === a.version &&
        p.target.id === x.brief &&
        p.target.revision === r.revision &&
        v.reference === a.thread &&
        v.revision === a.revision,
      409,
    );
    const match = candidate(resolve(a, t), b, t);
    ensure(match.ref === p.target.ref, 409);
    const prior = a.prior ? response.parse(a.prior) : undefined;
    const derive = (
      reply: ReturnType<typeof response.parse>,
      created: Date,
      previous?: typeof prior,
    ) => {
      const q = reply.quote;
      ensure(q, 409);
      const result = recheck(b, match.checks, v, reply, t, created.toISOString(), previous);
      const check = (id: string) => result.checks.find((k) => k.id === id)?.verdict ?? "UNKNOWN";
      const hard = result.checks.filter(
        (k) => k.mandatory && !["region", "capacity", "delivery", "budget"].includes(k.id),
      );
      const technical = hard.some((k) => k.verdict === "FAIL")
        ? "FAIL"
        : hard.length && hard.every((k) => k.verdict === "PASS")
          ? "PASS"
          : "UNKNOWN";
      const fields = v.fields;
      const destinations = [b.destination, ...b.additional];
      const deliveryScoped =
        !!q.terms?.delivered && JSON.stringify(destinations) === JSON.stringify(fields.destinations);
      const conditions = [
        q.conditions,
        q.exclusions,
        reply.limitations,
        ...reply.answers.map((a) => a.condition),
      ].filter(Boolean);
      const input = offer.parse({
        now,
        scope,
        product: b.product,
        unit: b.unit,
        destinations,
        access: true,
        visible: true,
        scopeMatches:
          q.line === b.product &&
          q.unit === b.unit &&
          fields.quantity === b.quantity &&
          (!(b.personalization || b.material) || !!fields.specifications) &&
          !b.extra.some((k) => ["scope", "order scope"].includes(k.field)) &&
          (!b.packSize || q.terms?.packSize === b.packSize),
        withdrawn: false,
        superseded: false,
        sameRevision: p.target.version === r.version,
        buyerQuantity: b.quantity,
        quoteQuantity: q.quantity,
        buyerCurrency: b.currency,
        currency: q.currency,
        budgetMinor: b.totalCeilingMinor,
        budgetOperator: b.ceilingOperator,
        unitMinor: q.unitPrice,
        baseMinor: q.base,
        statedTotalMinor: q.total,
        technical,
        availability: check("capacity"),
        region: check("region"),
        arrivalBy: b.arriveBy,
        strictArrival: b.strictDeadline,
        arrivalWindow: deliveryScoped && q.earliest && q.latest ? [q.earliest, q.latest] : null,
        openCondition: !!(
          conditions.length ||
          !match.complete ||
          match.fresh !== "CURRENT" ||
          result.issues.some((i) => i.id !== "budget" || i.why.startsWith("Reconcile")) ||
          check("delivery") === "FAIL" ||
          check("budget") === "FAIL" ||
          reply.answers.some(
            (a) =>
              a.state === "UNSUPPORTED" || (a.state === "CONFIRMED_BY_SUPPLIER" && a.value === "no"),
          ) ||
          !deliveryScoped
        ),
        terms: { ...sourceTerms(q), delivered: deliveryScoped },
        expiry: q.validUntil,
        responseEnd: reply.validThrough,
        selected: x.selected,
        requiredExtras: b.personalization
          ? ["customization", "unique names", "names", "personalization"]
          : [],
      });
      const total = reply.answers.find((a) => a.id === "budget" && a.state === "CONFIRMED_BY_SUPPLIER");
      if (total) {
        try {
          const cost = calculate(input);
          if (
            (cost.lower !== null && Number(total.value) < cost.lower) ||
            (cost.upper !== null && Number(total.value) > cost.upper)
          ) {
            input.statedTotalMinor = Number(total.value);
            input.openCondition = true;
          }
        } catch {
          input.openCondition = true;
        }
      }
      return { input, conditions, result, q };
    };
    const { input, conditions, result, q } = derive(response.parse(a.payload), a.created, prior);
    const volume = result.claims.find(
      (k) => k.question === "capacity" && k.resolved && !k.denied,
    )?.normalized;
    const declaredCapacity =
      typeof volume === "number" &&
      Number.isSafeInteger(volume) &&
      volume >= 0 &&
      !input.openCondition &&
      result.checks.some(
        (k) =>
          k.id === "capacity" &&
          k.reference === "Inquiry declaration · capacity" &&
          k.verdict === "PASS",
      )
        ? volume
        : undefined;
    const previousInput = prior?.quote ? derive(prior, a.priorCreated).input : null;
    const source = {
      ...versions,
      scope,
      supplier: match.ref,
      publication: a.version,
      brief: x.brief,
      confirmed: r.revision,
      inquiry: a.thread,
      revision: a.revision,
      response: a.id,
      number: a.number,
      quoted: a.created.toISOString(),
      digest: fingerprint([a.digest, a.payload, a.id, a.settingsVersion, zone]),
    };
    return {
      previousInput,
      declaredCapacity,
      source,
      name: match.name,
      version: p.target.version,
      lockVersion: a.lockVersion,
      conditions,
      input,
      checks: result.checks,
      previous: match.outcome,
      quote: q,
      canDraft: a.state === "PARTIALLY_ANSWERED" || a.state === "RESPONSE_RECEIVED",
      visible: v,
    };
  });
  return {
    entries,
    now,
    truncated: rows.length > cap,
    cap,
    scope,
    order: {
      product: b.product,
      quantity: b.quantity,
      unit: b.unit,
      destinations: [b.destination, ...b.additional],
      deadline: b.arriveBy,
      strict: b.strictDeadline,
      zone,
      currency: b.currency,
      ceiling: b.totalCeilingMinor,
      operator: b.ceilingOperator,
      revision: r.revision,
    },
  };
}
