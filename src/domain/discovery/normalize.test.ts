import { describe, expect, it } from "vitest";
import { normalizeObjective } from "./normalize";

const objective = {
  id: "018f5c4a-4a1b-7c21-90ab-8b83afbd2201",
  revision: 1,
  inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2202",
  categories: ["comprehensive"],
  quantity: 10_000,
  unit: "pieces",
  deliveryBy: "2027-01-20",
  permittedSources: ["authorized-suppliers", "inquiry"],
  permittedCapabilities: ["supplier.search", "evidence.gaps"],
};
const source = {
  inquiryId: objective.inquiryId,
  revision: 3,
  quantity: 10_000,
  unit: "Pieces",
  deliveryBy: "2027-01-25",
  destination: "Pune",
  maxTotalPaise: 500_000_00,
  authorizedOfferId: null,
  authorizedOfferRevision: null,
  authorizedFulfillmentPlanId: null,
  authorizedFulfillmentPlanRevision: null,
  authorizedSimulationId: null,
  authorizedSimulationRevision: null,
  authorizedAlternativeId: null,
  authorizedAlternativeRevision: null,
  authorizedNegotiationId: null,
  authorizedNegotiationRevision: null,
};
const now = new Date("2026-12-16T10:00:00.000Z");

describe("discovery objective normalization", () => {
  it("produces canonical hard constraints and category completion criteria", () => {
    const result = normalizeObjective(objective, source, now);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.hard).toMatchObject({ quantity: 10_000, unit: "Pieces", deliveryBy: "2027-01-20", destination: "Pune", maxTotalPaise: 500_000_00 });
    expect(result.value.completion).toEqual([{ category: "comprehensive", target: "requirement-assessment", minimum: 1 }]);
    expect(result.value.asOf).toBe(now.toISOString());
  });

  it("rejects an inquiry identity or quantity that differs from the authorized source", () => {
    const wrongInquiry = normalizeObjective({ ...objective, inquiryId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2299" }, source, now);
    const wrongQuantity = normalizeObjective({ ...objective, quantity: 9_999 }, source, now);
    expect(wrongInquiry.ok && wrongQuantity.ok).toBe(false);
    if (!wrongInquiry.ok) expect(wrongInquiry.issues[0].code).toBe("SOURCE_MISMATCH");
    if (!wrongQuantity.ok) expect(wrongQuantity.issues[0].code).toBe("SCOPE_CONFLICT");
  });

  it("rejects a later delivery deadline, conflicting destination and unauthorized pins", () => {
    expect(normalizeObjective({ ...objective, deliveryBy: "2027-02-01" }, source, now).ok).toBe(false);
    expect(normalizeObjective({ ...objective, destination: "Delhi" }, source, now).ok).toBe(false);
    expect(normalizeObjective({ ...objective, offerId: "018f5c4a-4a1b-7c21-90ab-8b83afbd2299" }, source, now).ok).toBe(false);
  });

  it("rejects a deadline before the injected reference instant", () => {
    const result = normalizeObjective({ ...objective, deliveryBy: "2026-12-15" }, source, now);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((x) => x.code === "INVALID_DELIVERY_WINDOW")).toBe(true);
  });

  it("surfaces absent source facts as unknown instead of inventing them", () => {
    const noFacts = { ...source, deliveryBy: null, destination: null, maxTotalPaise: null };
    const result = normalizeObjective({ ...objective, deliveryBy: null }, noFacts, now);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.unknowns).toEqual(["delivery deadline", "destination", "commercial ceiling"]);
  });
});
