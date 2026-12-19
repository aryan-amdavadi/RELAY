import { task, type Task } from "./contracts";

export type PlanError = { code: "invalid-task" | "duplicate-task" | "missing-dependency" | "self-dependency" | "cycle"; taskId: string | null };
export type TaskPlan = { ok: true; tasks: Task[]; batches: string[][] } | { ok: false; errors: PlanError[] };

const byPriority = (a: Task, b: Task) => b.priority - a.priority || a.id.localeCompare(b.id);

export function planTasks(raw: unknown): TaskPlan {
  if (!Array.isArray(raw) || raw.length > 100) return { ok: false, errors: [{ code: "invalid-task", taskId: null }] };
  const parsed = raw.map((value) => task.safeParse(value));
  if (parsed.some((x) => !x.success)) return { ok: false, errors: [{ code: "invalid-task", taskId: null }] };
  const tasks = parsed.map((x) => (x as { success: true; data: Task }).data);
  const errors: PlanError[] = [];
  const byId = new Map<string, Task>();
  for (const item of tasks) {
    if (byId.has(item.id)) errors.push({ code: "duplicate-task", taskId: item.id });
    else byId.set(item.id, item);
  }
  for (const item of tasks) {
    for (const dependency of item.dependencies) {
      if (dependency === item.id) errors.push({ code: "self-dependency", taskId: item.id });
      else if (!byId.has(dependency)) errors.push({ code: "missing-dependency", taskId: item.id });
    }
  }
  if (errors.length) return { ok: false, errors };

  const complete = new Set<string>();
  const batches: string[][] = [];
  while (complete.size < tasks.length) {
    const ready = tasks
      .filter((item) => !complete.has(item.id) && item.dependencies.every((id) => complete.has(id)))
      .sort(byPriority);
    if (!ready.length) return { ok: false, errors: [{ code: "cycle", taskId: null }] };
    batches.push(ready.map((item) => item.id));
    for (const item of ready) complete.add(item.id);
  }
  const order = batches.flat();
  const first = new Set(batches[0] ?? []);
  return {
    ok: true,
    tasks: order.map((id) => ({ ...byId.get(id)!, state: first.has(id) ? "ready" : "planned" })),
    batches,
  };
}

export function refreshTaskReadiness(tasks: Task[], completed: ReadonlySet<string>, failed: ReadonlySet<string>): Task[] {
  return tasks.map((item) => {
    if (!(["planned", "ready"].includes(item.state))) return item;
    if (item.dependencies.some((dependency) => failed.has(dependency)))
      return { ...item, state: "blocked", error: "capability" };
    const ready = item.dependencies.every((dependency) => completed.has(dependency));
    return { ...item, state: ready ? "ready" : "planned" };
  });
}
