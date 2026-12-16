import "server-only";
import { type Context, ensure } from "./access";
import { mayEdit, writer } from "../../domain/workspaces/policy";

// Alias r, first two parameters always come from a locked workspace context.
export const visible = "r.org=$1 and (r.creator=$2 or not r.private)";
export const scope = (c: Context) => [c.org, c.uid];
export function requireWriter(c: Context) {
  ensure(writer(c.role));
}
export async function resource(c: Context, id: string, version?: number) {
  const {
    rows: [r],
  } = await c.db.query(`select r.* from requirement r where ${visible} and r.id=$3 for update`, [
    ...scope(c),
    id,
  ]);
  ensure(r, 404);
  if (version !== undefined) {
    ensure(mayEdit(c.role, r.creator === c.uid, r.private));
    ensure(version === r.version, 409);
  }
  return r;
}
