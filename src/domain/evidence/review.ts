import { z } from "zod";
import { label } from "../suppliers/profile";
export const decisions = [
  "DOCUMENT_SUPPORTED",
  "INDEPENDENTLY_VERIFIED",
  "HISTORICAL_FULFILLMENT",
  "REJECTED",
  "DISPUTED",
  "REVOKED",
] as const;
export const decision = z.strictObject({
  decision: z.enum(decisions),
  reason: label,
  examined: z.literal("Yes"),
});
export function verdict(kind: (typeof decisions)[number], previous: string, current: boolean) {
  if (previous === "REVOKED") return null;
  if (kind === "REVOKED") return { review: kind, state: "UNKNOWN" };
  if (kind === "DISPUTED") return { review: "REJECTED", state: kind };
  if (previous !== "PENDING") return null;
  if (kind === "REJECTED") return { review: kind, state: "UNKNOWN" };
  return current ? { review: "ACCEPTED", state: kind } : null;
}
