import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { configure, policy } from "../../src/server/intelligence/policy";
import { defaults, sensitive } from "../../src/domain/intelligence/privacy";
afterAll(close);
it("separates opt in, revocation and workspace policy", async () => {
  const a = await fixture(),
    b = await fixture();
  const opt = { action: "consent", version: 0, permitted: true };
  expect(await run(a, policy)).toMatchObject({ settings: defaults, permitted: false });
  await run(a, (c) => configure(c, opt));
  await expect(run(a, (c) => configure(c, opt))).rejects.toMatchObject({ status: 409 });
  expect((await run(b, policy)).permitted).toBe(false);
  await run(a, (c) =>
    configure(c, { action: "policy", version: 0, settings: { ...defaults, tasks: ["COMPILE_INTENT"] } }),
  );
  await run(a, (c) => configure(c, { ...opt, version: 1, permitted: false }));
  expect(await run(a, policy)).toMatchObject({ version: 1, permitted: false, consentVersion: 2 });
  for (const x of ["fixture@example.test", "Aadhaar", "confidential", "account no", "API key"])
    expect(sensitive(x)).toBe(true);
});
import { write, detail } from "../../src/server/services/requirements";
it("attaches private DNA to each saved revision", async () => {
  const a = await fixture();
  await run(a, async (c) => {
    const text = "150 boxes under ₹45000";
    const id = await write(c, { type: "create", text, request: crypto.randomUUID(), private: true });
    for (const type of ["save", "correct"]) {
      const { record } = await detail(c, id);
      await write(c, {
        type,
        id,
        version: record.version,
        ...(type === "save" ? { text } : { field: "quantity", value: "200 boxes" }),
      });
    }
    const { rows } = await c.db.query(
      "select dna from revision where org=$1 and brief=$2 order by number",
      [c.org, id],
    );
    expect(rows.map((r) => r.dna.revision)).toEqual([1, 2]);
    expect(rows[0].dna.fingerprint).not.toBe(rows[1].dna.fingerprint);
  });
});
