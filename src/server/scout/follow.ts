import { key, lock, snapshot } from "./core";
import { ensure, type Context } from "../services/access";
import { inspect } from "./evaluate";
import { limits } from "../../domain/scout/lifecycle";
import { revise } from "./approval";
import type { questions } from "../../domain/pricing/questions";
export async function follow(
  c: Context,
  raw: unknown,
  now = new Date(),
  commercial?: ReturnType<typeof questions>,
) {
  const x = key.parse(raw),
    r = await lock(c, x.id, "buyer", x.version);
  ensure(!r.draft, 409);
  const { result, l, item } = await inspect(c, r, now);
  const count = await c.db.query("select count(*)::int n from inquiry_delivery where inquiry=$1", [
    r.id,
  ]);
  ensure(count.rows[0].n <= limits.followups, 429);
  const s = await snapshot(c, r);
  const prompts: Record<string, string> = {};
  for (const issue of result.issues) prompts[issue.id] = issue.why;
  for (const a of item.payload.answers)
    if (a.state === "CONDITIONAL") prompts[a.id] = "What would resolve your stated conditions?";
  if (
    item.payload.quote?.validUntil &&
    Date.parse(item.payload.quote.validUntil) - now.getTime() < 3 * 86400000
  )
    prompts.budget = "Please confirm current validity.";
  const checks = l.row.checks.map((k) => {
    const resolved = result.claims.find((a) => a.question === k.id && a.resolved);
    return !prompts[k.id] && resolved
      ? { ...k, verdict: resolved.denied ? ("FAIL" as const) : ("PASS" as const) }
      : k;
  });
  const next = { ...r, revision: r.revision + 1, version: r.version + 1 };
  await c.db.query(
    "update inquiry set state='DRAFT',revision=revision+1,version=version+1,updated=now(),deadline=null where id=$1",
    [r.id],
  );
  return revise(
    c,
    next,
    { ...l, row: { ...l.row, checks } },
    { ...s.dna.plan.settings, purpose: "RESPONSE_FOLLOW_UP", due: null, edits: {} },
    true,
    prompts,
    commercial,
  );
}
