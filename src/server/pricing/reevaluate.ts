import { assess } from "../../domain/pricing/assess";
import { summarize } from "../../domain/matching/engine";
import { versions } from "../../domain/pricing/contracts";
import { fingerprint } from "../intelligence/dna";
import { ensure, type Context } from "../services/access";
import { resource } from "../services/authorization";
import { project } from "./project";
import { reference } from "./draft";
export async function reevaluate(c: Context, raw: unknown) {
  const x = reference.parse(raw);
  const {
    entries: [row],
    now,
  } = await project(c, { brief: x.brief, ids: [x.id] });
  ensure(row.lockVersion === x.version && row.source.digest === x.digest, 409);
  await resource(c, x.brief, row.version);
  const d = assess(row.input);
  ensure(!["INACTIVE", "STALE", "SCOPE_MISMATCH", "REVIEW"].includes(d.state) && d.expiry, 409);
  const checks = row.checks.map((k) => {
    if (!["budget", "delivery"].includes(k.id) || k.verdict === "FAIL") return k;
    const verdict = k.id === "budget" ? d.budget : d.arrival;
    if (
      k.condition ||
      ["STALE_CLAIM", "CONDITIONAL", "DISPUTED", "EXTERNAL_DEPENDENCY"].includes(k.reason)
    )
      return k;
    if (
      verdict !== "FAIL" &&
      (verdict !== "PASS" ||
        row.input.openCondition ||
        d.reasons.includes("DISCOUNT_UNCERTAIN") ||
        !row.input.terms.delivered ||
        d.reasons.includes("CONDITION_OPEN"))
    )
      return k;
    return {
      ...k,
      verdict,
      reason: "OFFER_" + k.id.toUpperCase(),
      reference: row.source.response,
    } as typeof k;
  });
  const key = fingerprint([row.source, versions, checks, d.state, d.budget, d.eligible]);
  const body = {
    key,
    source: row.source,
    before: row.previous,
    after:
      summarize(checks).outcome === "COMPATIBLE" && !d.eligible
        ? "NEEDS_CONFIRMATION"
        : summarize(checks).outcome,
    changed: checks.filter((k, i) => k !== row.checks[i]).map((k) => ({ id: k.id, verdict: k.verdict })),
    open: checks.filter((k) => k.mandatory && k.verdict === "UNKNOWN").map((k) => k.id),
    asOf: now,
  };
  await c.db.query(
    "insert into inquiry_event(inquiry,revision,actor,kind,side,audience,body) values($1,$2,$3,'OFFER_RECHECK','buyer','buyer',$4) on conflict do nothing",
    [x.id, row.source.revision, c.uid, body],
  );
  return (
    await c.db.query<{ body: typeof body }>(
      "select body from inquiry_event where inquiry=$1 and kind='OFFER_RECHECK' and audience='buyer' and body->>'key'=$2",
      [x.id, key],
    )
  ).rows[0].body;
}
