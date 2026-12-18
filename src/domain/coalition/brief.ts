import type { Task } from "./model";
// Only these fields cross the disclosure boundary. No graph, allocation list or private constraints.
export type TaskBrief = Pick<
  Task,
  "product" | "process" | "unit" | "spec" | "location" | "format" | "yieldBps" | "split"
> & {
  day: string;
  quantity: number;
  inputs: Omit<Task["inputs"][number], "from">[];
  final: boolean;
};
export type Binding = {
  clarify?: boolean;
  brief: TaskBrief;
  scope: string;
  digest: string;
  option: string;
};
