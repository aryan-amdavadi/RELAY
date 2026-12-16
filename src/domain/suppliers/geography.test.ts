import { it, expect } from "vitest";
import { coverage, destination } from "./geography";
it("keeps location separate from service, preserves postal codes and bounds delivery", () => {
  const s = coverage.parse({ city: "Surat", postal: "0012", localDelivery: "Yes", international: "No" });
  expect(destination(s, { city: "Surat" }, "localDelivery")).toBe("UNKNOWN");
  expect(destination(s, { city: "Surat", postal: "0012" }, "localDelivery")).toBe("DECLARED");
  expect(destination(s, { city: "Surat" }, "international")).toBe("UNSUPPORTED");
  expect(destination(coverage.parse({}), { state: "Gujarat" }, "domestic")).toBe("UNKNOWN");
});
