import { z } from "zod";
import { note } from "../suppliers/profile";
import { normalize } from "../capabilities/taxonomy";
import { list, type Claim } from "../capabilities/schema";
export const workflow = z
  .strictObject({
    capability: z.uuid(),
    target: z.uuid(),
    relation: z.enum(["DEPENDS_ON", "CAN_PRECEDE", "SUBCONTRACTS_TO"]),
    transfer: note,
    quality: note,
    setup: note,
    optional: z.enum(["No", "Yes"]).default("No"),
  })
  .refine((e) => e.capability !== e.target && (e.optional === "No" || e.relation === "CAN_PRECEDE"));
export function missing(s: Claim, predecessors: Claim[]) {
  const available = predecessors.filter(
    (p) =>
      p.status === "ACTIVE" && p.support === "SUPPORTED" && !p.conditions && p.execution === "IN_HOUSE",
  );
  return {
    missing: list(s.upstream).filter((n) => !available.some((p) => normalize(p.name) === normalize(n))),
    external: predecessors.filter((p) => p.execution === "SUBCONTRACTED").map((p) => p.name),
    exclusions: [
      ...list(s.exclusions),
      ...(s.personalization === "UNSUPPORTED" ? ["Individual personalization"] : []),
    ],
  };
}
