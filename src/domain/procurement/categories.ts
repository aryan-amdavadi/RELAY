export const labels = {
  product: "Product name",
  category: "Category",
  quantity: "Quantity & units",
  budget: "Budget",
  destination: "Delivery location",
  deadline: "Arrival deadline",
  production: "Production",
  dispatch: "Dispatch",
  event: "Event date",
  approval: "Artwork approval",
  dimensions: "Dimensions",
  material: "Material",
  construction: "Box construction",
  printing: "Printing",
  method: "Printing method",
  personalization: "Individual personalization",
  artwork: "Artwork ready",
  finishing: "Finishing",
  color: "Color",
  packaging: "Packaging",
  customization: "Customization",
  quality: "Quality",
  preferences: "Preferences",
  exclusions: "Exclusions",
  other: "Additional requirements",
};
export type Key = keyof typeof labels;
export const keys = Object.keys(labels) as Key[];
export const categories = [
  "Custom gift boxes",
  "Printed packaging",
  "Corporate merchandise",
  "Custom T-shirts",
  "Event printing",
  "Generic procurement",
] as const;
export type Category = (typeof categories)[number];

interface CategoryRules {
  product: RegExp;
  required: Key[];
  optional: Key[];
  units: string[];
  capabilities: string[];
  questions: Partial<Record<Key, string>>;
  ambiguity: RegExp;
}

const count = ["pieces", "units", "sets", "packs", "dozens", "pairs"];
export const registry: Record<Category, CategoryRules> = {
  "Custom gift boxes": {
    product: /gift\s*box(?:es)?|गिफ्ट बॉक्स|गिफ्ट डिब्बे|ગિફ્ટ બોક્સ/i,
    required: ["dimensions", "material", "printing"],
    optional: ["construction", "finishing", "color", "personalization", "customization", "packaging"],
    units: ["boxes", ...count],
    capabilities: ["Box making", "Finishing", "Personalization"],
    questions: {
      dimensions: "What dimensions should each box have?",
      material: "What should the boxes be made of?",
    },
    ambiguity: /premium|customi[sz]ed|best material|good finishing/i,
  },
  "Printed packaging": {
    product: /packaging boxes|printed packaging|cartons?|mailers?|packaging/i,
    required: ["material", "dimensions"],
    optional: ["printing", "construction", "finishing"],
    units: ["boxes", ...count],
    capabilities: ["Packaging", "Printing"],
    questions: { dimensions: "What size should the packaging be?" },
    ambiguity: /standard size/i,
  },
  "Corporate merchandise": {
    product: /corporate gifts?|merchandise|gifts?|mugs?|bottles?|\bpens?\b/i,
    required: ["customization"],
    optional: ["color", "material", "printing"],
    units: count,
    capabilities: ["Branding"],
    questions: { customization: "How should each item be branded?" },
    ambiguity: /premium/i,
  },
  "Custom T-shirts": {
    product: /(?:corporate )?t[- ]?shirts?\b/i,
    required: ["dimensions", "material", "printing"],
    optional: ["color", "method", "customization"],
    units: count,
    capabilities: ["Garment production", "Printing"],
    questions: { dimensions: "What sizes and quantities do you need?" },
    ambiguity: /standard size/i,
  },
  "Event printing": {
    product: /brochures?|flyers?|banners?|posters?|invitations?|event printing/i,
    required: ["dimensions", "material"],
    optional: ["finishing", "color", "method"],
    units: [...count, "metres"],
    capabilities: ["Printing"],
    questions: { material: "Which paper stock or substrate?" },
    ambiguity: /good finishing/i,
  },
  "Generic procurement": {
    product: /\bbox(?:es)?\b|बॉक्स|બોક્સ/i,
    required: [],
    optional: ["packaging", "printing", "customization", "dimensions", "material"],
    units: [...count, "boxes", "kg", "g", "litres", "metres"],
    capabilities: ["Supply"],
    questions: { product: "What product do you need?" },
    ambiguity: /standard size/i,
  },
};
