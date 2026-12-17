// Separate commercial labels. All other mandatory costs explicitly included in the test price.
type Label = {
  name: string;
  patch: Record<string, unknown>;
  terms: Record<string, unknown>;
  low?: number;
  high?: number | null;
  eligible: boolean;
  codes: string[];
};
export const held: Label[] = [
  {
    name: "Freight bundled",
    patch: { unitMinor: 28001 },
    terms: { extras: [{ key: "freight", amount: 99000, disposition: "INCLUDED" }] },
    low: 4200150,
    high: 4200150,
    eligible: true,
    codes: [],
  },
  {
    name: "No proof charge",
    patch: { unitMinor: 24000 },
    terms: { extras: [{ key: "proof", amount: null, disposition: "WAIVED" }] },
    low: 3600000,
    high: 3600000,
    eligible: true,
    codes: [],
  },
  {
    name: "Tooling reverses headline",
    patch: { unitMinor: 21000 },
    terms: { extras: [{ key: "tooling", amount: 1500000, disposition: "EXTRA" }] },
    low: 4650000,
    high: 4650000,
    eligible: false,
    codes: [],
  },
  {
    name: "Undisclosed handling",
    patch: { unitMinor: 25333 },
    terms: { extras: [{ key: "handling", amount: null, disposition: "EXTRA" }] },
    low: 3799950,
    high: null,
    eligible: false,
    codes: ["UNPRICED_MANDATORY"],
  },
  {
    name: "Incomplete inclusion",
    patch: { unitMinor: 24800 },
    terms: { remainderIncluded: false },
    low: 3720000,
    high: null,
    eligible: false,
    codes: ["UNPRICED_MANDATORY"],
  },
  {
    name: "Crate range",
    patch: { unitMinor: 29500 },
    terms: { extras: [{ key: "crate", amount: [3000, 79000], disposition: "EXTRA" }] },
    low: 4428000,
    high: 4504000,
    eligible: false,
    codes: ["STRADDLES"],
  },
  {
    name: "Unknown arrival",
    patch: { arrivalWindow: null, unitMinor: 26900 },
    terms: {},
    low: 4035000,
    high: 4035000,
    eligible: false,
    codes: ["ARRIVAL_UNKNOWN"],
  },
  {
    name: "Artwork prerequisite",
    patch: { openCondition: true, unitMinor: 27800 },
    terms: {},
    low: 4170000,
    high: 4170000,
    eligible: false,
    codes: ["CONDITION_OPEN"],
  },
  {
    name: "Wrong extended total",
    patch: { unitMinor: 24800, statedTotalMinor: 3720002 },
    terms: {},
    eligible: false,
    codes: ["TOTAL_MISMATCH"],
  },
  {
    name: "Ambiguous validity",
    patch: { unitMinor: 22200 },
    terms: { end: null },
    low: 3330000,
    high: 3330000,
    eligible: false,
    codes: ["VALIDITY_UNKNOWN"],
  },
];
