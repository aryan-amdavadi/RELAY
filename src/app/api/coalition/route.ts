import { z } from "zod";
import { identity, sameOrigin } from "@/server/auth";
import { ensure, Denied, workspace } from "@/server/services/access";
import { plans } from "@/server/coalition/plans";
const input = z.strictObject({ actor: z.string().max(128), org: z.uuid(), data: z.unknown() });
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const id = await identity(req.headers);
    ensure(id, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 32000, 413);
    const x = input.parse(await req.json());
    ensure(x.actor === id.uid, 401);
    const result = await workspace(id, x.org, (c) => plans(c, x.data, () => req.signal.aborted));
    return Response.json(result, { headers });
  } catch (e) {
    return new Response(null, {
      headers,
      status:
        e instanceof Denied ? e.status : e instanceof z.ZodError || e instanceof SyntaxError ? 422 : 503,
    });
  }
}
