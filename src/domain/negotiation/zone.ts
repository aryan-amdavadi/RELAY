export type Boundary = { amount: number; basis: "confirmed" | "conditional" | "hypothetical" };
export function zone(max: number | null, floor?: Boundary) {
  const outcome =
    max == null || !floor
      ? "INSUFFICIENT"
      : floor.amount > max
        ? "NONE"
        : floor.basis === "confirmed"
          ? "SUPPORTED"
          : floor.basis === "conditional"
            ? "CONDITIONAL"
            : "HYPOTHETICAL";
  return {
    max,
    floor: floor ?? null,
    outcome,
    reason: !floor
      ? "Supplier limit unknown. Asking price is not a floor."
      : max === null
        ? "Buyer ceiling unknown."
        : outcome === "NONE"
          ? "No overlap on supplied bounds."
          : "Overlap only on stated amounts. Confirm scope, authority and validity.",
  };
}
