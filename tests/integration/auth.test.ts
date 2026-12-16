import { expect, it, afterAll } from "vitest";
import { identity, origin } from "../../src/server/auth";
import { POST } from "../../src/app/api/auth/[...all]/route";
import { pool, close } from "../../src/server/db";
afterAll(close);
function call(action: string, body: object = {}, cookie = "", from = origin) {
  return POST(
    new Request(origin + "/api/auth/" + action, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin: from, host: new URL(origin).host, "content-type": "application/json", cookie },
    }),
  );
}
it("registers, authenticates, expires and revokes opaque sessions", async () => {
  const credentials = { email: crypto.randomUUID() + "@example.test", password: crypto.randomUUID() };
  const signup = { ...credentials, name: "Fixture" };
  expect((await call("sign-up/email", signup, "", "https://example.invalid")).status).toBe(403);
  const first = await call("sign-up/email", signup);
  expect(first.status).toBe(204);
  const cookie = (r: Response) => r.headers.getSetCookie()[0].split(";")[0];
  const get = (r: Response) => identity(new Headers({ cookie: cookie(r) }));
  expect(await get(first)).toBeTruthy();
  expect((await call("sign-up/email", signup)).ok).toBe(false);
  expect((await call("sign-in/email", { ...credentials, password: crypto.randomUUID() })).ok).toBe(false);
  const second = await call("sign-in/email", credentials);
  expect((await call("revoke-other-sessions", {}, cookie(second))).ok).toBe(true);
  expect(await get(first)).toBeNull();
  expect((await call("sign-out", {}, cookie(second))).ok).toBe(true);
  expect(await get(second)).toBeNull();
  const third = await call("sign-in/email", credentials);
  await pool().query('update session set "expiresAt"=now() where id=$1', [(await get(third))!.sid]);
  expect(await get(third)).toBeNull();
});
it("checks a fresh password before deleting a synthetic personal account", async () => {
  const { POST: handle } = await import("../../src/app/api/workspace/route");
  const signup = {
    name: "Test",
    email: crypto.randomUUID() + "@example.test",
    password: crypto.randomUUID(),
  };
  const result = await call("sign-up/email", signup);
  const cookie = result.headers.getSetCookie()[0].split(";")[0];
  const id = await identity(new Headers({ cookie }));
  const org = (await pool().query("select id from organization where personal=$1", [id!.uid])).rows[0].id;
  function erase(password: string) {
    return handle(
      new Request(origin + "/api/workspace", {
        method: "POST",
        headers: { origin, host: new URL(origin).host, "content-type": "application/json", cookie },
        body: JSON.stringify({
          org,
          actor: id!.uid,
          action: { type: "erase", password, confirmation: "DELETE" },
        }),
      }),
    );
  }
  expect((await erase(crypto.randomUUID())).status).toBe(400);
  expect((await erase(signup.password)).ok).toBe(true);
  expect(await identity(new Headers({ cookie }))).toBeNull();
});
it("rejects anonymous workspace requests and stops excessive signup attempts", async () => {
  const { POST: workspace } = await import("../../src/app/api/workspace/route");
  const response = await workspace(
    new Request(origin + "/api/workspace", {
      method: "POST",
      headers: { origin, host: new URL(origin).host, "content-type": "application/json" },
      body: "{}",
    }),
  );
  expect(response.status).toBe(401);
  const body = {
    name: "Fixture",
    email: crypto.randomUUID() + "@example.test",
    password: crypto.randomUUID(),
  };
  let limited = false;
  for (let i = 0; i < 23; i++)
    if ((await call("sign-up/email", body)).status === 429) {
      limited = true;
      break;
    }
  expect(limited).toBe(true);
});
it("denies anonymous and cross-origin intelligence requests", async () => {
  const { POST } = await import("../../src/app/api/intelligence/route");
  for (const [from, status] of [
    [origin, 401],
    ["https://invalid.example", 403],
  ] as const) {
    const r = await POST(
      new Request(origin + "/api/intelligence", {
        method: "POST",
        headers: { origin: from, host: new URL(origin).host, "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(r.status).toBe(status);
    expect(r.headers.get("Cache-Control")).toContain("no-store");
  }
});
