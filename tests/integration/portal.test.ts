import { it, expect, afterAll } from "vitest";
import { run, fixture } from "./helpers";
import { steps, studio } from "./portal";
import { profile, onboarding } from "../../src/server/services/portal";
import { close } from "../../src/server/db";
afterAll(close);
it("resumes one private portal, rejects duplicates and personal activation", async () => {
  const a = await studio();
  expect(await run(a, profile)).toMatchObject({
    version: 9,
    step: 8,
    lifecycle: "ACTIVE_PRIVATE",
    published: null,
  });
  await expect(run(a, (c) => onboarding(c, 0, { action: "step", data: steps[0] }))).rejects.toMatchObject(
    { status: 409 },
  );
  await expect(run(await fixture(), profile)).rejects.toThrow();
});
import { metrics } from "../../src/server/services/metrics";
it("counts only stored portal activity", async () => {
  const a = await studio();
  const p = await run(a, profile);
  const { counts, rows } = await run(a, (c) => metrics(c, p!.id));
  expect(counts.active).toBe(0);
  expect(rows).toHaveLength(9);
});
import { saveClaim, claims } from "../../src/server/services/claims";
const data = {
  name: "Fictional boxes",
  unit: "boxes",
  min: "100",
  max: "500",
  status: "ACTIVE",
  visibility: "MARKETPLACE_VISIBLE",
  support: "SUPPORTED",
  materials: "Paper",
};
it("appends capability revisions and restores without reactivating", async () => {
  const a = await studio();
  const id = await run(a, (c) => saveClaim(c, 9, { data }));
  await run(a, (c) => saveClaim(c, 10, { id, data: { ...data, max: "600" } }));
  await run(a, (c) => saveClaim(c, 11, { id, action: "restore", revision: 1 }));
  const p = await run(a, profile);
  expect((await run(a, (c) => claims(c, p!)))[0]).toMatchObject({
    version: 3,
    max: 500,
    spec: { status: "DRAFT" },
  });
});
import { inventory, registerAsset } from "../../src/server/services/resources";
it("rejects foreign assets and preserves private unknown throughput", async () => {
  const a = await studio(),
    b = await studio();
  const capability = await run(a, (c) => saveClaim(c, 9, { data }));
  await run(a, (c) =>
    registerAsset(c, 10, { action: "facility", data: { name: "Lab", kind: "Office", location: "Test" } }),
  );
  const read = () => run(a, async (c) => inventory(c, (await profile(c))!));
  const asset = {
    data: {
      name: "Test",
      kind: "Production machine",
      facility: (await read()).locations[0].id,
      capability,
    },
  };
  await expect(run(b, (c) => registerAsset(c, 9, asset))).rejects.toThrow();
  await run(a, (c) => registerAsset(c, 11, asset));
  expect((await read()).resources[0].details.throughput).toBe("");
});
import { graph } from "../../src/server/services/graph";
it("projects private materials within one tenant", async () => {
  const a = await studio(),
    b = await studio();
  const id = await run(a, (c) => saveClaim(c, 9, { data }));
  const p = (await run(a, profile))!;
  expect((await run(a, (c) => graph(c, p))).walk(id, 1, 20, "USES")).toHaveLength(2);
  await expect(run(b, (c) => graph(c, p))).rejects.toThrow();
});
import { projection } from "../../src/server/services/graph";
it("sends the explorer no business contact or dangling edges", async () => {
  const a = await studio();
  await run(a, (c) => saveClaim(c, 9, { data }));
  const view = await run(a, async (c) => projection(await graph(c, (await profile(c))!)));
  expect(JSON.stringify(view)).not.toContain("Private fixture");
  expect(view.edges.every((e) => view.nodes.some((n) => n.id === e.to))).toBe(true);
});
import { addPlan, planning } from "../../src/server/services/planning";
it("serializes simultaneous capacity edits", async () => {
  const a = await studio(),
    capability = await run(a, (c) => saveClaim(c, 9, { data }));
  const write = () =>
    run(a, (c) =>
      addPlan(c, 10, {
        capability,
        from: "2026-01-01",
        to: "2026-12-31",
        quantity: 500,
        unit: "boxes",
        period: "working day",
        kind: "Effective",
      }),
    );
  expect(
    (await Promise.allSettled([write(), write()])).filter((r) => r.status === "fulfilled"),
  ).toHaveLength(1);
  expect((await run(a, async (c) => planning(c, (await profile(c))!))).entries).toHaveLength(1);
});
import { addWindow } from "../../src/server/services/planning";
it("keeps local operating hours and rejects stale calendars", async () => {
  const a = await studio(),
    capability = await run(a, (c) => saveClaim(c, 9, { data }));
  const save = () =>
    run(a, (c) =>
      addWindow(c, 10, {
        capability,
        kind: "Holiday",
        from: "2026-12-31",
        to: "2026-12-31",
        start: "09:00",
        end: "17:00",
      }),
    );
  await save();
  await expect(save()).rejects.toMatchObject({ status: 409 });
  expect((await run(a, async (c) => planning(c, (await profile(c))!))).windows[0].zone).toBe(
    "Asia/Kolkata",
  );
});
import { generate, savePassport, versions } from "../../src/server/services/passport";
it("freezes a private passport and restricts buyer projection", async () => {
  const a = await studio();
  await run(a, (c) => saveClaim(c, 9, { data }));
  const p = (await run(a, profile))!;
  const draft = await run(a, (c) => generate(c, p, []));
  expect(JSON.stringify(draft.publicView)).not.toContain("Private fixture");
  expect(draft.publicView.regions).toEqual([]);
  await run(a, (c) => savePassport(c, 10, ["regions"]));
  const next = (await run(a, profile))!;
  expect(next.published).toBeNull();
  expect((await run(a, (c) => versions(c, next)))[0].view.regions).toEqual(["Surat"]);
});
import { connect, dependencies } from "../../src/server/services/workflows";
it("stores dependencies, rejects cycles and foreign graph nodes", async () => {
  const a = await studio(),
    b = await studio();
  const one = await run(a, (c) => saveClaim(c, 9, { data: { ...data, upstream: "Cut" } })),
    two = await run(a, (c) =>
      saveClaim(c, 10, { data: { ...data, name: "Cut", execution: "IN_HOUSE" } }),
    );
  const link = (user: typeof a, v: number, capability: string, target: string) =>
    run(user, (c) => connect(c, v, { data: { capability, target, relation: "DEPENDS_ON" } }));
  await link(a, 11, one, two);
  await expect(link(a, 12, two, one)).rejects.toThrow();
  await expect(link(b, 9, two, one)).rejects.toThrow();
  const result = await run(a, async (c) => dependencies(c, (await profile(c))!));
  expect(result.items.find((i) => i.id === one)?.missing).toEqual([]);
  expect(result.edges).toHaveLength(1);
});
import { publication } from "../../src/server/services/publication";
import { onboarding as updateBusiness } from "../../src/server/services/portal";
it("publishes only a saved approved revision, isolates edits and withdraws", async () => {
  const a = await studio();
  await run(a, (c) => saveClaim(c, 9, { data }));
  await run(a, (c) => savePassport(c, 10, []));
  await expect(run(a, (c) => publication(c, 11, { action: "publish" }))).rejects.toThrow();
  await run(a, (c) => publication(c, 11, { action: "publish", approved: true }));
  await run(a, (c) =>
    updateBusiness(c, 12, { action: "step", step: 0, data: { ...steps[0], name: "Private revision" } }),
  );
  const p = (await run(a, profile))!;
  expect(p.published).toBe(11);
  expect((await run(a, (c) => versions(c, p)))[0].view.name).toBe("Fictional Print");
  await run(a, (c) => publication(c, 13, { action: "unpublish" }));
  expect((await run(a, profile))!.published).toBeNull();
});
import { discover } from "../../src/server/services/discovery";
it("filters only approved projections and excludes withdrawn suppliers", async () => {
  const a = await studio(),
    b = await fixture(),
    name = crypto.randomUUID();
  await run(a, (c) => updateBusiness(c, 9, { action: "step", step: 0, data: { ...steps[0], name } }));
  await run(a, (c) => saveClaim(c, 10, { data }));
  await run(a, (c) => savePassport(c, 11, ["regions"]));
  const find = (q = {}) => run(b, (c) => discover(c, { name, ...q }));
  expect((await find()).results).toHaveLength(0);
  await run(a, (c) => publication(c, 12, { action: "publish", approved: true }));
  expect(
    (await find({ region: "surat", quantity: "200", unit: "boxes", material: "paper" })).results,
  ).toHaveLength(1);
  expect((await find({ quantity: 1000, unit: "boxes" })).results).toHaveLength(0);
  expect(
    (await find({ availability: "Unknown", freshness: "CURRENT", support: "SUPPORTED" })).results,
  ).toHaveLength(1);
  expect((await find({ evidence: "INDEPENDENTLY_VERIFIED" })).results).toHaveLength(0);
  expect(JSON.stringify(await find())).not.toContain("Private fixture");
  await run(a, (c) => publication(c, 13, { action: "unpublish" }));
  expect((await find()).results).toHaveLength(0);
});
import { pool } from "../../src/server/db";
import { moderate, moderationQueue } from "../../src/server/services/review";
it("separates scoped moderators, suspends disputes and reinstates privately", async () => {
  const a = await studio(),
    b = await fixture(),
    claim = await run(a, (c) => saveClaim(c, 9, { data }));
  await run(a, (c) => savePassport(c, 10, []));
  await run(a, (c) => publication(c, 11, { action: "publish", approved: true }));
  const p = (await run(a, profile))!;
  const decide = (u: typeof a, v: number, decision: string) =>
    run(u, (c) => moderate(c, v, { id: p.id, data: { claim, decision, reason: "Synthetic review" } }));
  await expect(decide(b, 12, "suspend")).rejects.toThrow();
  for (const u of [a, b])
    await pool().query("insert into review_grant(org,profile,uid,scope) values($1,$2,$3,'moderate')", [
      p.org,
      p.id,
      u.uid,
    ]);
  await expect(decide(a, 12, "suspend")).rejects.toThrow();
  await decide(b, 12, "dispute");
  expect(await run(a, profile)).toMatchObject({ lifecycle: "SUSPENDED", published: null });
  await expect(run(a, (c) => saveClaim(c, 13, { data }))).rejects.toThrow();
  await decide(b, 13, "reinstate");
  expect(await run(a, profile)).toMatchObject({ lifecycle: "ACTIVE_PRIVATE", published: null });
  expect((await run(b, moderationQueue))[0].history).toHaveLength(2);
});
