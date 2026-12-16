import { it, expect, afterAll } from "vitest";
import { fixture, run } from "./helpers";
import { close } from "../../src/server/db";
import { team } from "../../src/server/services/teams";
afterAll(close);
it("onboards once and transfers ownership without losing the last owner", async () => {
  const a = await fixture(),
    b = await fixture();
  const home = await run(a, async (c) => c.org);
  expect(await run(a, async (c) => c.org)).toBe(home);
  const org = await run(a, (c) => team(c, { type: "createOrg", name: "Test team" }));
  const id = await run(a, (c) => team(c, { type: "invite", email: b.email, role: "MEMBER" }));
  await run(b, (c) => team(c, { type: "accept", id }));
  await expect(run(a, (c) => team(c, { type: "leave" }))).rejects.toThrow();
  await run(a, (c) => team(c, { type: "transfer", id: b.uid }));
  expect(await run(b, async (c) => [c.org, c.role])).toEqual([org, "OWNER"]);
  await run(a, (c) => team(c, { type: "switch", id: home }));
  expect(await run(a, async (c) => c.personal)).toBe(true);
});
it("denies unauthorized switches, escalations and removed members", async () => {
  const a = await fixture(),
    b = await fixture();
  const org = await run(a, (c) => team(c, { type: "createOrg", name: "Private" }));
  await expect(run(b, (c) => team(c, { type: "switch", id: org }))).rejects.toThrow();
  const id = await run(a, (c) => team(c, { type: "invite", email: b.email, role: "MEMBER" }));
  await run(b, (c) => team(c, { type: "accept", id }));
  await expect(run(b, (c) => team(c, { type: "rename", name: "Denied" }))).rejects.toThrow();
  await run(a, (c) => team(c, { type: "role", id: b.uid, role: "ADMIN" }));
  await expect(run(b, (c) => team(c, { type: "transfer", id: a.uid }))).rejects.toThrow();
  await run(a, (c) => team(c, { type: "remove", id: b.uid }));
  expect(await run(b, async (c) => c.personal)).toBe(true);
  await expect(run({ ...b, sid: a.sid }, async (c) => c.org)).rejects.toThrow();
});
it("requires the verified recipient, enforces expiry and revocation and accepts only once", async () => {
  const a = await fixture(),
    b = await fixture(),
    other = await fixture();
  await run(a, (c) => team(c, { type: "createOrg", name: "Review" }));
  const invite = () => run(a, (c) => team(c, { type: "invite", email: b.email, role: "VIEWER" }));
  const accept = (id?: string) => run(b, (c) => team(c, { type: "accept", id }));
  const dead = await invite();
  await run(a, (c) => team(c, { type: "revoke", id: dead }));
  await expect(accept(dead)).rejects.toThrow();
  const expired = await invite();
  await run(a, (c) =>
    c.db.query("update invitation set expires=now() where id=$1 and org=$2", [expired, c.org]),
  );
  await expect(accept(expired)).rejects.toThrow();
  const id = await invite();
  await expect(run(other, (c) => team(c, { type: "accept", id }))).rejects.toThrow();
  await run(a, (c) => c.db.query('update "user" set "emailVerified"=false where id=$1', [b.uid]));
  await expect(accept(id)).rejects.toThrow();
  await run(a, (c) => c.db.query('update "user" set "emailVerified"=true where id=$1', [b.uid]));
  expect(
    (await Promise.allSettled([accept(id), accept(id)])).filter((r) => r.status === "fulfilled"),
  ).toHaveLength(1);
});
