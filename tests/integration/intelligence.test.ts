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
import { reserve, reconcileUsage } from "../../src/server/intelligence/usage";
const prices = {
  inputCap: 5000,
  outputCap: 500,
  inputRate: 1,
  outputRate: 2,
  model: "mock",
  pricing: "test",
  timeout: 1000,
  daily: 9999999999,
  monthly: 9999999999,
  request: 6000,
  user: 12000,
};
async function enable(a: Awaited<ReturnType<typeof fixture>>, limit = 6000) {
  await run(a, async (c) => {
    await configure(c, {
      action: "policy",
      version: 0,
      settings: {
        tasks: ["COMPILE_INTENT"],
        daily: limit,
        monthly: limit,
        userDaily: limit,
        request: limit,
        complexOnly: false,
      },
    });
    await configure(c, { action: "consent", version: 0, permitted: true });
  });
}
it("serializes concurrent reservations and retains the timeout ceiling", async () => {
  const a = await fixture();
  await enable(a);
  const book = () => run(a, (c) => reserve(c, prices, "COMPILE_INTENT", "Synthetic evaluation"));
  const ids = (await Promise.all([book(), book(), book()])).filter(Boolean);
  expect(ids).toHaveLength(1);
  await run(a, (c) =>
    reconcileUsage(c, ids[0]!, prices, {
      ok: false,
      error: "TIMEOUT",
      latency: 10,
      provider: "OpenAI",
      model: "mock",
    }),
  );
  expect(await book()).toBeNull();
});
it("rolls back failed reservations and reconciles reported token counts once", async () => {
  const a = await fixture();
  await enable(a);
  await expect(
    run(a, async (c) => {
      await reserve(c, prices, "COMPILE_INTENT", "Synthetic");
      throw Error("rollback");
    }),
  ).rejects.toThrow();
  const id = await run(a, (c) => reserve(c, prices, "COMPILE_INTENT", "Synthetic"));
  const settle = () =>
    run(a, (c) =>
      reconcileUsage(c, id!, prices, {
        ok: true,
        provider: "OpenAI",
        model: "mock",
        data: { version: 1, claims: [] },
        latency: 6,
        input: 200,
        output: 10,
      }),
    );
  await settle();
  await expect(settle()).rejects.toThrow();
  expect(
    (await run(a, (c) => c.db.query("select estimate from ai_usage where org=$1", [c.org]))).rows,
  ).toEqual([{ estimate: "220" }]);
});
import { dashboard } from "../../src/server/intelligence/dashboard";
it("reports private scoped counters with no credentials or prompts", async () => {
  const a = await fixture(),
    b = await fixture();
  await enable(a);
  await run(a, (c) => reserve(c, prices, "COMPILE_INTENT", "Synthetic"));
  const summary = await run(a, dashboard);
  expect(summary.model).toBeUndefined();
  expect(summary.rows[0]).toMatchObject({ requests: 1, held: "6000", pending: 1 });
  expect(summary.day).toBe("0");
  expect((await run(b, dashboard)).rows).toHaveLength(0);
});
import { analyze } from "../../src/server/intelligence/analyze";
import { openai } from "../../src/server/intelligence/providers";
import { instructions } from "../../src/server/intelligence/firewall";
async function prepared() {
  const a = await fixture(),
    text = "150 boxes under ₹45000";
  await enable(a, 12000);
  const id = await run(a, (c) =>
    write(c, { type: "create", text, private: true, request: crypto.randomUUID() }),
  );
  await run(a, (c) => write(c, { type: "save", text, id, version: 1 }));
  const org = await run(a, async (c) => c.org);
  const x = {
    org,
    actor: a.uid,
    id,
    version: 2,
    task: "COMPILE_INTENT",
    preview: text,
    approved: true,
    mode: "HYBRID",
  };
  return { a, x };
}
it("rechecks authority before cache use, retries once and bills attempts separately", async () => {
  const { a, x } = await prepared();
  let count = 0;
  const provider = openai(
    "mock",
    "",
    500,
    async () => {
      if (++count === 1) return Response.json({}, { status: 429 });
      const data = {
        version: 1,
        claims: [{ field: "budget", quote: "₹45000", value: "₹50000", start: 16, end: 22 }],
      };
      return Response.json({
        id: "fixture",
        status: "completed",
        model: "mock",
        output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(data) }] }],
        usage: { input_tokens: 100, output_tokens: 20 },
      });
    },
    instructions,
  );
  const request = () => analyze(a, x, new AbortController().signal, { prices, provider });
  expect((await request()).review[0].outcome).toBe("CONFLICT");
  expect((await request()).reason).toContain("Reused");
  expect((await run(a, dashboard)).rows[0]).toMatchObject({ requests: 2, success: 1, failed: 1 });
  await run(a, (c) => configure(c, { action: "consent", version: 1, permitted: false }));
  expect((await request()).review).toHaveLength(0);
  expect(count).toBe(2);
});
