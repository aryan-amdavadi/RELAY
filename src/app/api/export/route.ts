import { identity } from "../../../server/auth";
import { workspace } from "../../../server/services/access";
import { exportData } from "../../../server/services/settings";
export async function GET(req: Request) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Content-Disposition": 'attachment; filename="relay-export.json"',
  };
  try {
    const id = await identity(req.headers);
    const org = new URL(req.url).searchParams.get("org");
    if (id && org) return Response.json(await workspace(id, org, exportData), { headers });
  } catch {}
  return new Response(null, { status: 403, headers });
}
