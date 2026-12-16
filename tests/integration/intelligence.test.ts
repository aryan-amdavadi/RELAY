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
import { studio } from "./portal";
import { saveClaim } from "../../src/server/services/claims";
import { savePassport } from "../../src/server/services/passport";
it("separates semantic views and omits private dependencies", async () => {
  const a = await studio();
  await run(a, async (c) => {
    await saveClaim(c, 9, {
      action: "claim",
      data: {
        name: "Foil stamping",
        unit: "boxes",
        upstream: "synthetic restricted",
        status: "ACTIVE",
        visibility: "MARKETPLACE_VISIBLE",
      },
    });
    await savePassport(c, 10, []);
    const priv = (await c.db.query("select dna from capability_revision where org=$1", [c.org])).rows[0]
      .dna;
    const pub = (await c.db.query("select dna from passport where org=$1", [c.org])).rows[0].dna;
    expect(priv.upstream).toBe("synthetic restricted");
    expect(JSON.stringify(pub)).not.toContain("restricted");
    expect(pub.claims[0].concepts[0].id).toBe("foil-stamping");
  });
});
import { retrievalQuery } from "../../src/server/intelligence/retrieval";
it("runs PostgreSQL lexical lookup with only approved revisions", async () => {
  const a = await fixture();
  const { rows } = await run(a, (c) => c.db.query(retrievalQuery("unlisted-" + crypto.randomUUID())));
  expect(rows).toHaveLength(0);
});
import { publication } from "../../src/server/services/publication";
import { candidates } from "../../src/server/intelligence/search";
it("finds approved aliases and removes withdrawn snapshots immediately", async () => {
  const a = await studio(),
    b = await fixture();
  const name = "synthetic" + crypto.randomUUID().replaceAll("-", "");
  await run(a, async (c) => {
    await saveClaim(c, 9, {
      action: "claim",
      data: {
        name,
        unit: "boxes",
        taxonomy: "variable-data-printing",
        status: "ACTIVE",
        visibility: "MARKETPLACE_VISIBLE",
      },
    });
    await savePassport(c, 10, []);
  });
  const lookup = () => run(b, (c) => candidates(c, name));
  expect(await lookup()).toHaveLength(0);
  await run(a, (c) => publication(c, 11, { action: "publish", approved: true }));
  expect(await lookup()).toHaveLength(1);
  expect(
    (await run(b, (c) => candidates(c, "VDP"))).some((x) => x.matched.includes("variable-data-printing")),
  ).toBe(true);
  await run(a, (c) => publication(c, 12, { action: "unpublish" }));
  expect(await lookup()).toHaveLength(0);
});
import { scenario } from "../../src/domain/intelligence/scenario";
it("adopts a preview as a new unconfirmed revision exactly once", async () => {
  const a = await fixture(),
    text = "150 boxes within 12 days";
  const id = await run(a, (c) =>
    write(c, { type: "create", text, private: true, request: crypto.randomUUID() }),
  );
  await run(a, (c) => write(c, { type: "save", text, id, version: 1 }));
  const i = (await run(a, (c) => detail(c, id))).intent!;
  const { action } = scenario(i, "quantity", "200 boxes", i.created);
  const adopt = () => run(a, (c) => write(c, { ...action, id, version: 2 }));
  await adopt();
  expect((await run(a, (c) => detail(c, id))).intent).toMatchObject({
    revision: 2,
    confirmed: false,
    corrections: { quantity: "200 boxes" },
  });
  await expect(adopt()).rejects.toMatchObject({ status: 409 });
});
