import { z } from "zod";
import { dayCount, requirementSchema, rupees, scopeSchema, type Requirement } from "./requirements";

export const offerSchema = z.object({
  id: z.string().trim().min(1),
  scope: scopeSchema,
  totalPaise: z.int().nonnegative().nullish(),
  includesAllCharges: z.boolean().nullish(),
  arrivalDays: z.int().nonnegative().nullish(),
  individualPrinting: z.boolean().nullish(),
});

export type Offer = z.infer<typeof offerSchema>;
export type Verdict = "FEASIBLE" | "INCOMPATIBLE" | "NEEDS_CONFIRMATION";
type Check = {
  status: "pass" | "fail" | "unknown";
  expected: string;
  observed: string;
  evidence: string;
  reason: string;
};

export function evaluateOffer(requirement: Requirement, offer: Offer) {
  const req = requirementSchema.parse(requirement);
  const quote = offerSchema.parse(offer);
  const scope = quote.scope;
  const covered = scope.description === req.description &&
    scope.destination === req.destination && scope.quantity === req.quantity &&
    scope.printing === req.printing;

  // Terms of a different job cannot prove either a pass or a failure.
  const total = covered && quote.includesAllCharges ? quote.totalPaise : null;
  const arrival = covered ? quote.arrivalDays : null;
  const prints = covered ? quote.individualPrinting : null;
  const affordable = total != null && (req.operator === "under"
    ? total < req.budgetPaise : total <= req.budgetPaise);
  const describe = (s: Offer["scope"]) =>
    `${s.quantity} · ${s.destination} · Printing ${s.printing ? "required" : "optional"} · ${s.description}`;

  const checks = {
    scope: {
      expected: describe(req),
      observed: describe(scope),
      evidence: "Original quotation scope",
      status: covered ? "pass" : "unknown",
      reason: covered ? "Order details match" : "Reconfirm the revised brief",
    },
    budget: {
      expected: `${req.operator} ${rupees(req.budgetPaise)}`,
      observed: total == null ? "Unknown" : rupees(total),
      evidence: "Total including setup, applicable printing, tax and delivery",
      status: total == null ? "unknown" : affordable ? "pass" : "fail",
      reason: total == null ? "All-in total unverified"
        : total === req.budgetPaise ? affordable ? "At budget" : "Must be below the limit"
        : affordable ? rupees(req.budgetPaise - total) + " below budget"
        : rupees(total - req.budgetPaise) + " over budget",
    },
    delivery: {
      expected: "Within " + dayCount(req.days),
      observed: arrival == null ? "Unknown" : dayCount(arrival),
      evidence: "Quoted calendar days to arrival",
      status: arrival == null ? "unknown" : arrival <= req.days ? "pass" : "fail",
      reason: arrival == null ? "Arrival unverified"
        : arrival === req.days ? "Arrives on deadline"
        : arrival < req.days ? dayCount(req.days - arrival) + " to spare"
        : dayCount(arrival - req.days) + " past deadline",
    },
    printing: {
      expected: req.printing ? "Distinct print per box" : "Optional",
      observed: prints == null ? "Unknown" : prints ? "Available" : "Unavailable",
      evidence: "Supplier statement on individual printing",
      status: !req.printing || prints ? "pass" : prints == null ? "unknown" : "fail",
      reason: !req.printing ? "Individual printing optional" : prints ? "Individual printing confirmed"
        : prints == null ? "Individual printing unverified" : "Individual printing unavailable",
    },
  } satisfies Record<string, Check>;

  const results = Object.values(checks);
  const unchecked = req.unchecked ?? [];
  const verdict: Verdict = results.some(c => c.status === "fail") ? "INCOMPATIBLE"
    : unchecked.length || results.some(c => c.status === "unknown") ? "NEEDS_CONFIRMATION" : "FEASIBLE";
  return { offer: quote, checks, verdict, unchecked };
}

export type Evaluation = ReturnType<typeof evaluateOffer>;

export function compareOffers(requirement: Requirement, offers: Offer[]) {
  const results = offers.map(offer => evaluateOffer(requirement, offer));
  const feasible = results.filter(row => row.verdict === "FEASIBLE")
    .sort(({ offer: a }, { offer: b }) =>
      a.totalPaise! - b.totalPaise! || a.arrivalDays! - b.arrivalDays! ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { results, feasible, recommended: feasible[0] ?? null };
}
