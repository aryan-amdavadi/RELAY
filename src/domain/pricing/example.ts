import { offer, type Offer } from "./contracts";
// Fictional worked example with explicitly confirmed scope, never a production default.
export function example(
  patch: Record<string, unknown> = {},
  terms: Record<string, unknown> = {},
): Offer {
  return offer.parse({
    now: "2026-12-17T09:00:00+05:30",
    access: true,
    visible: true,
    withdrawn: false,
    superseded: false,
    sameRevision: true,
    scopeMatches: true,
    scope: "synthetic-gift",
    product: "personalized rigid gift boxes",
    unit: "boxes",
    destinations: ["Ahmedabad"],
    buyerQuantity: 150,
    quoteQuantity: 150,
    buyerCurrency: "INR",
    currency: "INR",
    budgetMinor: 4500000,
    budgetOperator: "LTE",
    unitMinor: 29000,
    statedTotalMinor: null,
    technical: "PASS",
    region: "PASS",
    availability: "PASS",
    arrivalBy: "2026-12-29",
    arrivalWindow: ["2026-12-27", "2026-12-29"],
    openCondition: false,
    terms: {
      schema: 1,
      delivered: true,
      remainderIncluded: true,
      start: "2026-12-17T08:00:00+05:30",
      end: "2026-12-20T09:00:00+05:30",
      ...terms,
    },
    ...patch,
  });
}
