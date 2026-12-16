import { z } from "zod";
import { sensitive, type defaults } from "./privacy";
import { request, type Input } from "./contracts";
export const mode = z.enum(["DETERMINISTIC", "AI_ASSISTED", "HYBRID"]);
export type Mode = z.infer<typeof mode>;
export type Conditions = {
  mode: Mode;
  settings: typeof defaults;
  permitted: boolean;
  configured: boolean;
  budget: boolean;
  complete: boolean;
  ambiguous: boolean;
  safe: boolean;
};
export function route(i: Input, c: Conditions) {
  const local = (reason: string) => ({ external: false, reason });
  if (c.mode === "DETERMINISTIC") return local("Local mode selected");
  if (!request.safeParse(i).success) return local("Unsupported input or size");
  if (!c.settings.tasks.includes(i.task)) return local("Workspace policy disallows this task");
  if (!c.permitted) return local("Personal consent required");
  if (!c.configured) return local("Provider unavailable");
  if (!c.safe || sensitive(i.source)) return local("Private or restricted content");
  if (!c.budget) return local("Usage limit reached");
  const complex =
    i.source.length > 120 ||
    /[^\x20-\x7e₹]|\b(?:except|unless|split|if|personaliz\w+|fragile|outsourced|chahiye)\b/i.test(
      i.source,
    );
  if (c.settings.complexOnly && c.complete && !c.ambiguous && !complex)
    return local("Local interpretation sufficient");
  return {
    external: true,
    reason: c.ambiguous
      ? "Unresolved ambiguity"
      : complex
        ? "Complex or multilingual description"
        : c.complete
          ? "Requested second reading"
          : "Incomplete local interpretation",
  };
}
