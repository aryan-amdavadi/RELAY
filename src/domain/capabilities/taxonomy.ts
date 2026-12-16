export const families = {
  "Packaging manufacturing": [
    "Rigid box manufacturing",
    "Folding carton manufacturing",
    "Corrugated box manufacturing",
  ],
  "Paper and board conversion": ["Die cutting", "Board cutting", "Folding", "Gluing"],
  Printing: [
    "Offset printing",
    "Digital printing",
    "Screen printing",
    "UV printing",
    "Variable-data printing",
  ],
  Finishing: ["Foil stamping", "Embossing", "Debossing", "Lamination", "Spot UV", "Coating"],
  "Corporate merchandise": ["Merchandise branding", "Engraving"],
  "Textile customization": ["Heat transfer", "Embroidery"],
  Assembly: ["Assembly", "Surface wrapping"],
  "Quality inspection": ["Quality inspection"],
  "Packaging and fulfillment": ["Packing", "Dispatch"],
  "Logistics coordination": ["Shipment coordination"],
};
export const units = ["pieces", "boxes", "sets", "kg", "metres", "sheets", "jobs"] as const;
export const materials = [
  "Kraft paper",
  "Corrugated board",
  "Rigid board",
  "Duplex board",
  "Art paper",
  "Cotton",
  "Polyester",
  "Recycled paper",
  "Wood",
  "Acrylic",
];
const aliases: Record<string, string[]> = {
  "Rigid box manufacturing": ["rigid boxes", "rigid gift boxes"],
  "Folding carton manufacturing": ["folding cartons"],
  "Variable-data printing": ["variable data printing", "VDP"],
};
export const taxonomy = Object.entries(families).flatMap(([category, names]) =>
  names.map((name) => ({
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    category,
    aliases: aliases[name] ?? [],
    description: name + " within " + category,
    specifications: ["dimensions", "finish", "tolerance"],
    units,
    materials: category === "Textile customization" ? materials.slice(5, 7) : materials,
    limits: ["quantity", "dimensions", "customization"],
    schema: 1,
  })),
);
export const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, " ");
export const canonical = (s: string) =>
  taxonomy.find((t) => [t.name, ...t.aliases].some((k) => normalize(k) === normalize(s)));
