import type { Category } from "./contracts";
import type { execute } from "../simulation/run";
export type Run = ReturnType<typeof execute>;
export function diagnose(r: Run, participants: number) {
  const gaps: { cause: string; target: Category[]; task?: string }[] = [];
  const add = (cause: string, target: Category[], task?: string) => gaps.push({ cause, target, task });
  if (participants === 1) add("Single supplier exposure", ["supplier", "allocation", "coalition"]);
  if (!("trace" in r)) add(r.status, ["schedule", "coalition"]);
  else {
    if (r.time !== "PASS") add("Delivery " + r.time, ["transport", "schedule", "specification"]);
    if (r.short) add("Short by " + r.short, ["allocation", "supplier"]);
    if (r.budget !== "PASS") add("Budget " + r.budget, ["supplier", "allocation", "process"]);
    for (const i of r.issues)
      add(
        i.reason,
        /capacity|limit|availability/i.test(i.reason)
          ? ["allocation", "supplier", "process"]
          : /material|grade/i.test(i.reason)
            ? ["material", "component", "process"]
            : ["coalition", "supplier"],
      );
    for (const t of r.trace)
      if (t.reason !== "Ready")
        add(
          t.reason,
          t.kind === "delivery" || t.kind === "transfer"
            ? ["transport", "schedule"]
            : ["schedule", "coalition", "supplier"],
          t.id,
        );
  }
  return gaps;
}
