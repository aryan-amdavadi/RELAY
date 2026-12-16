import { configure } from "../../../server/intelligence/policy";
import { candidates } from "../../../server/intelligence/search";
import { supplierCommand } from "../../../server/services/portal";
import { settings, erase } from "../../../server/services/settings";
import { library } from "../../../server/services/library";
import { auth, identity, sameOrigin } from "../../../server/auth";
import { workspace, Denied, ensure, type Context } from "../../../server/services/access";
import { write, detail, autosave } from "../../../server/services/requirements";
import { team, teamAction } from "../../../server/services/teams";
import { z } from "zod";
const payload = z.strictObject({
  org: z.uuid(),
  actor: z.string().max(128),
  action: z.looseObject({ type: z.string() }),
});
async function dispatch(c: Context, a: z.infer<typeof payload>["action"]) {
  if (a.type === "intelligenceSettings") {
    await configure(c, a.change);
    return { ok: true };
  }
  if (a.type === "semantic") return candidates(c, a.query);
  if (a.type === "supplier") return supplierCommand(c, a);
  if (a.type === "settings") return settings(c, a);
  if (a.type === "erase") return erase(c);
  if (a.type === "list") return library(c, a);
  if (teamAction.safeParse(a).success) return { org: await team(c, a) };
  if (a.type === "latest") return detail(c, z.uuid().parse(a.id));
  const id = a.type === "autosave" ? await autosave(c, a) : await write(c, a);
  return a.type === "delete" ? {} : detail(c, id);
}
export async function POST(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    ensure(sameOrigin(req));
    const id = await identity(req.headers);
    ensure(id, 401);
    const input = payload.parse(await req.json());
    ensure(input.actor === id.uid, 401);
    if (input.action.type === "delete" || input.action.type === "erase") {
      const password = z.string().min(10).max(128).parse(input.action.password);
      try {
        ensure((await auth().api.verifyPassword({ headers: req.headers, body: { password } })).status);
      } catch {
        throw new Denied(400);
      }
      delete input.action.password;
      if (input.action.type === "erase") ensure(input.action.confirmation === "DELETE", 422);
    }
    const data = await workspace(id, input.org, (c) => dispatch(c, input.action));
    return Response.json(data, { headers });
  } catch (e) {
    const status =
      e instanceof Denied ? e.status : e instanceof z.ZodError || e instanceof SyntaxError ? 422 : 500;
    return new Response(null, { status, headers });
  }
}

// Guest import first resolves the destination without transmitting the draft.
export async function GET(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const id = await identity(req.headers);
    if (id)
      return Response.json(
        await workspace(id, null, async (c) => {
          const {
            rows: [o],
          } = await c.db.query("select name from organization where id=$1", [c.org]);
          return { name: o.name, org: c.org, actor: c.uid, viewer: c.role === "VIEWER" };
        }),
        { headers },
      );
  } catch {}
  return new Response(null, { status: 401, headers });
}
