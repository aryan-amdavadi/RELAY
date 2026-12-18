import type { Commercial } from "./normalize";
import type { Policy } from "./contracts";
import type { Fallback } from "./fallback";
export function leverage(x: Commercial, p: Policy, b: Fallback) {
  const factors: {
    subject: string;
    source: string;
    effect: string;
    limit: string;
    disclose: false;
    fresh: boolean;
  }[] = [];
  const add = (subject: string, source: string, effect: string, limit: string) =>
    factors.push({ subject, source, effect, limit, disclose: false, fresh: x.valid });
  if (b.stronger)
    add(
      "Fallback",
      "Eligible scoped comparison",
      "Review lower exposure",
      "Switching costs and availability need rechecking",
    );
  if (
    x.valid &&
    p.request.quantity &&
    p.request.quantity > x.terms.quantity &&
    p.allow.includes("quantity") &&
    x.terms.tiers.length
  )
    add("Volume", "Declared price bands", "Reprice the larger lot", "Check stock, demand and capacity");
  if (p.request.shift && p.request.shift > 0 && p.allow.includes("shift"))
    add("Flexibility", "Buyer permission", "Offer scheduling latitude", "Less deadline buffer");
  if (p.request.deposit && p.allow.includes("deposit"))
    add("Advance", "Buyer proposal", "Earlier supplier cash", "More cash at risk");
  return factors;
}
