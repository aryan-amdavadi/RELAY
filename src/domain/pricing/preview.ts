import type { Quote } from "../scout/quote";
import { calculate } from "./calculate";
import { sourceTerms } from "./source";
export function previewPrice(q: Quote, destinations: string[] | undefined, now: string) {
  try {
    const cost = calculate({
      now,
      terms: sourceTerms(q),
      buyerQuantity: q.quantity,
      quoteQuantity: q.quantity,
      destinations: destinations ?? [],
      currency: q.currency,
      unitMinor: q.unitPrice,
      baseMinor: q.base,
      statedTotalMinor: q.total,
      requiredExtras: [],
      selected: [],
    });
    return {
      lower: cost.lower,
      upper: cost.upper,
      missing: cost.missing,
      checks: cost.reasons,
      cash: cost.cash,
    };
  } catch (e) {
    return { review: e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : "INVALID_AMOUNT" };
  }
}
