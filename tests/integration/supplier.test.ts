import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { register, capabilityRecords } from "../../src/server/services/suppliers";
afterAll(close);
const interval = { observed: "2026-01-01T00:00:00.000Z", expires: "2027-01-01T00:00:00.000Z" };
const data = {
  name: "Synthetic Lab",
  category: "Paper",
  areas: ["Surat"],
  optIn: false,
  capability: {
    ...interval,
    process: "Cutting",
    materials: ["Paper"],
    min: 1,
    max: 100,
    unit: "pieces",
    customization: ["Size"],
    region: "Surat",
    lead: "Calendar days",
    capacity: "Past sample",
  },
  evidence: {
    ...interval,
    source: "Fixture",
    method: "Statement",
    kind: "SELF_DECLARED",
    metadata: { reference: "test" },
  },
};
it("keeps declarations private and expires evidence", async () => {
  const a = await fixture(),
    b = await fixture();
  const id = await run(a, (c) => register(c, data));
  expect(await run(b, (c) => capabilityRecords(c, id))).toHaveLength(0);
  const read = (date: string) => run(a, (c) => capabilityRecords(c, id, new Date(date)));
  expect((await read("2026-05-01"))[0]).toMatchObject({
    state: "SELF_DECLARED",
    availability: "UNKNOWN",
  });
  expect((await read("2027-05-01"))[0].state).toBe("EXPIRED");
  await expect(
    run(a, (c) =>
      register(c, { ...data, evidence: { ...data.evidence, kind: "INDEPENDENTLY_VERIFIED" } }),
    ),
  ).rejects.toThrow();
});
