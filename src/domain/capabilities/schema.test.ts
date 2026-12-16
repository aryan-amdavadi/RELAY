import { it, expect } from "vitest";
import { spec, compatibility, restore } from "./schema";
import { canonical } from "./taxonomy";
const s = spec.parse({
  name: "Boxes",
  unit: "boxes",
  support: "SUPPORTED",
  min: "100",
  materials: "Paper",
  exclusions: "Names",
});
it("maps reviewed aliases without promoting custom labels", () => {
  expect(canonical("vdp")?.name).toBe("Variable-data printing");
  expect(canonical("Novel")).toBeUndefined();
});
it("validates ranges and restores privately", () => {
  expect(spec.safeParse({ ...s, max: "80" }).success).toBe(false);
  expect(spec.parse({ ...s, thickness: "0.25" }).thickness).toBe("0.25");
  expect(restore({ ...s, status: "ACTIVE" }).status).toBe("DRAFT");
});
it("preserves uncertainty and incompatible units", () => {
  expect(compatibility(s, { quantity: 101, unit: "boxes" })).toBe("UNKNOWN");
  expect(compatibility(s, { quantity: 10, unit: "kg" })).toBe("UNKNOWN");
  expect(compatibility(s, { quantity: 10, unit: "boxes" })).toBe("UNSUPPORTED");
  expect(compatibility(s, { customization: "Names" })).toBe("UNSUPPORTED");
  expect(compatibility(s, { material: "Wood" })).toBe("UNKNOWN");
});
import { summary } from "../suppliers/passport";
it("projects only approved fields", () => {
  expect(
    JSON.stringify(summary({ ...s, source: "private", certification: "private", setup: "private" })),
  ).not.toContain("private");
});
