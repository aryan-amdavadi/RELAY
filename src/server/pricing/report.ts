import { assess } from "../../domain/pricing/assess";
import { questions } from "../../domain/pricing/questions";
import { versions } from "../../domain/pricing/contracts";
import type { Context } from "../services/access";
import { project } from "./project";
export async function report(c: Context, raw: unknown, clock = () => new Date()) {
  const { entries, now, cap, truncated } = await project(c, raw, clock);
  const rows = entries.map((r) => {
    const d = assess(r.input);
    const { source, name, lockVersion, quote, conditions } = r;
    return {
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
  return { versions, now, cap, truncated, rows, nonbinding: true };
}
export type Report = Awaited<ReturnType<typeof report>>;
