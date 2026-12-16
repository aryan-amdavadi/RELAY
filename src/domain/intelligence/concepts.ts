import { taxonomy, materials, normalize } from "../capabilities/taxonomy";
export const registryVersion = 1;
export type Relation =
  | "SYNONYM"
  | "BROADER_CONCEPT"
  | "NARROWER_CONCEPT"
  | "RELATED_CONCEPT"
  | "POTENTIAL_SUBSTITUTE"
  | "INCOMPATIBLE_CONCEPT";
const extra = [
  [
    "rigid-gift-box",
    "Rigid gift box",
    "Product",
    "rigid gift boxes",
    "rigid box",
    "rigid boxes",
    "रिजिड बॉक्स",
    "રિજિડ બોક્સ",
  ],
  ["gift-box", "Gift box", "Product", "gift boxes", "गिफ्ट बॉक्स", "ગિફ્ટ બોક્સ"],
  ["folding-carton", "Folding carton", "Product", "folding cartons"],
  [
    "personalization",
    "Individual personalization",
    "Customization",
    "individual name printing",
    "અલગ નામ",
    "अलग नाम",
    "alag naam",
  ],
  ["split", "Split delivery", "Delivery", "split shipment"],
  ["fragile", "Fragile handling", "Quality", "fragile"],
].map(([id, name, category, ...aliases]) => ({ id, name, category, aliases }));
const edges: [string, Relation, string][] = [
  ["rigid-gift-box", "BROADER_CONCEPT", "gift-box"],
  ["gift-box", "NARROWER_CONCEPT", "rigid-gift-box"],
  ["rigid-gift-box", "RELATED_CONCEPT", "rigid-box-manufacturing"],
  ["folding-carton", "RELATED_CONCEPT", "folding-carton-manufacturing"],
  ["foil-stamping", "RELATED_CONCEPT", "digital-printing"],
  ["personalization", "RELATED_CONCEPT", "variable-data-printing"],
];
export const registry = [
  ...taxonomy,
  ...extra,
  ...materials.map((name) => ({
    id: normalize(name).replaceAll(" ", "-"),
    name,
    category: "Material",
    aliases: [],
  })),
].map((c) => ({
  ...c,
  version: registryVersion,
  description: c.name + " · " + c.category,
  origin: "Maintainer review",
  labels: {
    en: c.name,
    hi: c.aliases.find((x) => /[\u0900-\u097f]/.test(x)),
    gu: c.aliases.find((x) => /[\u0a80-\u0aff]/.test(x)),
  },
  relations: edges
    .filter(([from]) => from === c.id)
    .map(([, relation, target]) => ({ relation, target })),
}));
const lookup = registry.map((c) => ({ id: c.id, terms: [c.name, ...c.aliases].map(normalize) }));
export function concepts(text: string) {
  const body = " " + normalize(text.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")) + " ";
  return lookup.flatMap(({ id, terms }) => {
    const term = terms.find((t) => body.includes(" " + t + " "));
    return term
      ? [{ id, term, method: term === terms[0] ? "Canonical" : "Alias", version: registryVersion }]
      : [];
  });
}
