import { compare, group } from "../../domain/pricing/compare";
import { thresholds } from "../../domain/pricing/threshold";
import { questions } from "../../domain/pricing/questions";
import { changes } from "../../domain/pricing/changes";
import { versions } from "../../domain/pricing/contracts";
import type { Context } from "../services/access";
import { project } from "./project";
export async function report(c: Context, raw: unknown, clock = () => new Date()) {
  const { entries, now, cap, truncated, order } = await project(c, raw, clock);
  const result = compare(entries.map((r) => ({ id: r.source.inquiry, input: r.input })));
  const rows = entries.map((r) => {
    const d = result.results.get(r.source.inquiry)!;
    const tiers = result.groups.find((g) => g.key === group(r.input))?.tiers;
    const rank = tiers?.findIndex((t) => t.ids.includes(r.source.inquiry)) ?? -1;
    const headroom = thresholds(r.input, d, tiers?.[0]?.total);
    const selected = r.input.selected;
    const options = r.input.terms.extras
      .filter((c) => c.disposition === "OPTIONAL" && !c.required)
      .map((c) => c.key);
    const { source, name, lockVersion, quote, conditions } = r;
    return {
      change: r.previousInput ? changes(r.previousInput, r.input) : null,
      rank,
      headroom,
      options,
      selected,
      tied: rank >= 0 && tiers![rank].ids.length > 1,
      source,
      name,
      lockVersion,
      quote,
      conditions,
      d,
      canDraft:
        r.canDraft &&
        !!questions(d.issues, r.visible).length &&
        !["INACTIVE", "STALE", "SCOPE_MISMATCH"].includes(d.state),
      checks: r.checks.map((k) => ({
        id: k.id,
        verdict: k.verdict,
        reason: k.reason,
        mandatory: k.mandatory,
      })),
    };
  });
  rows.sort(
    (a, b) =>
      (a.rank < 0 ? Infinity : a.rank) - (b.rank < 0 ? Infinity : b.rank) ||
      a.source.inquiry.localeCompare(b.source.inquiry),
  );
  return { order, versions, now, cap, truncated, rows, nonbinding: true };
}
export type Report = Awaited<ReturnType<typeof report>>;
export async function exportOffers(c: Context, raw: unknown) {
  await c.db.query("insert into audit(org,actor,kind) values($1,$2,'Offer comparison export')", [
    c.org,
    c.uid,
  ]);
  return report(c, raw);
}
