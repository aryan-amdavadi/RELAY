import { z } from "zod";
import { privacy, surface } from "../intent/evidence";
import { tasks } from "./contracts";
const budget = z.int().min(0).max(1000000000);
export const settings = z.strictObject({
  tasks: z.array(z.enum(tasks)).max(tasks.length),
  daily: budget,
  monthly: budget,
  userDaily: budget,
  request: budget,
  complexOnly: z.boolean(),
});
export const defaults: z.infer<typeof settings> = {
  tasks: [],
  daily: 0,
  monthly: 0,
  userDaily: 0,
  request: 0,
  complexOnly: true,
};
export const change = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("policy"), version: z.int().nonnegative(), settings }),
  z.strictObject({
    action: z.literal("consent"),
    version: z.int().nonnegative(),
    permitted: z.boolean(),
  }),
]);
export function sensitive(s: string) {
  return (
    !!privacy(s).length ||
    /(?:\d[ -]?){12}|[a-z]{5}\d{4}[a-z]|password|credential|api[ _-]?key|bearer |secret|confidential|private|aadhaar|bank|token|@|https?:|[\p{Cf}]|\b[a-z0-9_-]{30,}\b/iu.test(
      surface(s).normalize("NFKC"),
    )
  );
}
