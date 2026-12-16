import { z } from "zod";
import { identity, sameOrigin } from "../../../server/auth";
import { workspace, ensure, Denied } from "../../../server/services/access";
import { matching } from "../../../server/matching/service";
import { request } from "../../../domain/matching/contracts";
const body = z.strictObject({ actor: z.string().max(128), org: z.uuid(), command: request });
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const id = await identity(req.headers);
    ensure(id, 401);
    ensure(Number(req.headers.get("content-length") ?? Infinity) <= 18000, 413);
    const x = body.parse(await req.json());
    ensure(x.actor === id.uid, 401);
    return Response.json(await workspace(id, x.org, (c) => matching(c, x.command)), { headers });
  } catch (e) {
    return new Response(null, {
      headers,
      status:
        e instanceof Denied ? e.status : e instanceof z.ZodError || e instanceof SyntaxError ? 422 : 503,
    });
  }
}
