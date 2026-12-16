import { describe, expect, it } from "vitest";
import { blank, example, quotes } from "../demo/gift-boxes";
import { amount, draftSchema } from "./requirements";
import { compareOffers, evaluateOffer } from "./evaluate";

const req = draftSchema.parse(example);
const [a, b] = quotes;

describe("buyer inputs", () => {
  it.each(["", "0", "-4", "34.001", "1e4", "45,00", "Infinity", "90071992547409.92"])(
    "rejects invalid INR %s", value => expect(amount.safeParse(value).success).toBe(false));
  it("converts rupees exactly to paise", () => {
    expect(amount.parse("1,23,456.78")).toBe(12345678);
    expect(amount.parse("0.01")).toBe(1);
  });
  it.each(["0", "3.5", "-1", "", "1e2", "9007199254740992"])(
    "rejects invalid days %s", days => {
      expect(draftSchema.safeParse({ ...example, days }).success).toBe(false);
    });
  it("rejects incomplete briefs and invalid quotes", () => {
    expect(draftSchema.safeParse(blank).success).toBe(false);
    expect(() => evaluateOffer(req, { ...a, totalPaise: 1.5 })).toThrow();
    expect(() => evaluateOffer(req, { ...a, arrivalDays: -1 })).toThrow();
  });
});

describe("constraint decisions", () => {
  it("explains all three quotations", () => {
    const { results, recommended } = compareOffers(req, quotes);
    expect(results.map(r => r.verdict)).toEqual(["FEASIBLE", "INCOMPATIBLE", "NEEDS_CONFIRMATION"]);
    expect(recommended?.checks.budget.reason).toBe("₹6,500 below budget");
    expect(results[0].checks.delivery.reason).toBe("3 days to spare");
    expect(results[1].checks.delivery.reason).toBe("2 days past deadline");
    expect(results[2].checks.printing.status).toBe("unknown");
  });
  it("distinguishes strict and inclusive limits and allows arrival on day 12", () => {
    const exact = { ...a, totalPaise: req.budgetPaise, arrivalDays: 12 };
    expect(evaluateOffer(req, exact).verdict).toBe("INCOMPATIBLE");
    expect(evaluateOffer({ ...req, operator: "up to" }, exact).verdict).toBe("FEASIBLE");
  });
  it.each([{ totalPaise: null }, { arrivalDays: undefined }, { includesAllCharges: false },
    { includesAllCharges: undefined }, { individualPrinting: undefined }])(
    "requires confirmation for missing information %o", patch => {
      expect(evaluateOffer(req, { ...a, ...patch }).verdict).toBe("NEEDS_CONFIRMATION");
    });
  it("prioritizes failures over unknowns and price", () => {
    const result = evaluateOffer(req, { ...b, individualPrinting: null });
    expect(result.verdict).toBe("INCOMPATIBLE");
    expect(result.checks.printing.status).toBe("unknown");
    expect(evaluateOffer(req, { ...a, individualPrinting: false }).verdict).toBe("INCOMPATIBLE");
  });
  it.each([{ quantity: 151 }, { destination: "Surat" }, { description: "New design" }, { printing: false }])(
    "invalidates quotes for a different scope %o", change => {
      const result = compareOffers({ ...req, ...change }, quotes);
      expect(result.recommended).toBeNull();
      expect(result.results.every(r => r.verdict === "NEEDS_CONFIRMATION")).toBe(true);
    });
  it("ranks by total, arrival and ID", () => {
    const tied = [b, { ...a, id: "D" }, { ...a, id: "E", arrivalDays: 8 }, a];
    expect(compareOffers({ ...req, days: 14 }, tied).feasible.map(r => r.offer.id))
      .toEqual(["B", "E", "A", "D"]);
  });
  it("recomputes on changes without retaining a stale winner", () => {
    expect(compareOffers({ ...req, days: 14 }, quotes).recommended?.offer.id).toBe("B");
    expect(compareOffers({ ...req, budgetPaise: 3_500_000 }, quotes).recommended).toBeNull();
    expect(compareOffers(req, []).recommended).toBeNull();
  });
});
