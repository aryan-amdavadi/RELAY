import type { Offer } from "../domain/evaluate";
import type { Draft } from "../domain/requirements";

const scope = {
  description: "I need someone who can manufacture 150 customized premium gift boxes, deliver them to Ahmedabad within 12 days, handle individual printing and keep the total under ₹45,000.",
  quantity: 150,
  destination: "Ahmedabad",
  printing: true,
};

export const example: Draft = {
  description: scope.description,
  quantity: String(scope.quantity),
  destination: scope.destination,
  printing: "required",
  operator: "under",
  budget: "45,000",
  days: "12",
};

export const blank: Draft = {
  description: "", quantity: "", destination: "", printing: "",
  operator: "under", budget: "", days: "",
};

const common = { scope, includesAllCharges: true };
export const quotes: Offer[] = [
  { ...common, id: "A", totalPaise: 3_850_000, arrivalDays: 9, individualPrinting: true },
  { ...common, id: "B", totalPaise: 3_200_000, arrivalDays: 14, individualPrinting: true },
  { ...common, id: "C", totalPaise: 4_275_000, arrivalDays: 10, individualPrinting: null },
];
