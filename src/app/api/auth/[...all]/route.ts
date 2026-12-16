import { z } from "zod";
import { auth, origin, sameOrigin } from "../../../../server/auth";

const credentials = z.strictObject({ email: z.email().max(254), password: z.string().min(10).max(128) });
const actions = {
  "sign-up/email": credentials.extend({ name: z.string().trim().min(1).max(80) }),
  "sign-in/email": credentials,
  "sign-out": z.strictObject({}),
  "revoke-other-sessions": z.strictObject({}),
};
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const path = new URL(request.url).pathname.slice("/api/auth/".length);
  if (!Object.hasOwn(actions, path)) return new Response(null, { status: 404 });
  try {
    const parsed = actions[path as keyof typeof actions].safeParse(await request.json());
    if (!parsed.success) return new Response(null, { status: 400 });
    const headers = new Headers({
      "content-type": "application/json",
      origin,
      "x-forwarded-for": "127.0.0.1",
      cookie: request.headers.get("cookie") ?? "",
    });
    const response = await auth().handler(
      new Request(origin + "/api/auth/" + path, {
        method: "POST",
        headers,
        body: JSON.stringify(parsed.data),
      }),
    );
    const out = new Headers({ "Cache-Control": "private, no-store" });
    for (const cookie of response.headers.getSetCookie()) out.append("Set-Cookie", cookie);
    return new Response(null, {
      status: response.ok ? 204 : response.status === 429 ? 429 : 400,
      headers: out,
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
