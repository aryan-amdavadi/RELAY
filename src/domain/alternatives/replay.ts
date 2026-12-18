import { execute } from "../simulation/run";
import type { Model, Scenario } from "../simulation/model";
import type { assess } from "./evaluate";
import { verdict } from "./constraints";
export function mapStress(a: Model, b: Model, s: Scenario) {
  const changes = [];
  for (const edit of s.changes) {
    const t = a.tasks.find((t) => t.id === edit.task);
    if (!t || edit.target !== "task") return null;
    const matches = b.tasks.filter(
      (o) => o.stage === t.stage && o.kind === t.kind && o.units === t.units,
    );
    if (
      matches.length !== 1 ||
      a.tasks.filter((o) => o.stage === t.stage && o.kind === t.kind).length !== 1
    )
      return null;
    const item = matches[0];
    if (edit.pickup && item.departures) return null;
    changes.push({ ...edit, task: item.id });
  }
  return { ...s, changes };
}
export function replay(
  a: ReturnType<typeof assess>,
  cases: Scenario[],
  base?: Model,
  stop = () => false,
) {
  const checks = [...a.checks],
    run = execute(a.model, {}, {}, stop);
  const trials = cases.map((s) => {
    const change = base ? mapStress(base, a.model, s) : s;
    return change ? execute(a.model, change, {}, stop) : null;
  });
  for (const [i, r] of [run, ...trials].entries()) {
    if (r?.status === "WITHIN_MODEL") continue;
    const hard = r?.status === "CONFLICT" || r?.status === "INVALID";
    checks.push({
      kind: hard ? "hard" : "unknown",
      outcome: hard ? "fail" : "unknown",
      reason:
        (i ? cases[i - 1].name : "Baseline") +
        " · " +
        (r?.status ?? "Stress cannot be mapped") +
        (r && "failures" in r ? " " + r.failures.join(", ") : ""),
    });
  }
  return { ...a, checks, status: verdict(checks), run, trials };
}
