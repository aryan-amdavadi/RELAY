import "server-only";
import { type Context, ensure } from "./access";
import { current, advance } from "./portal";
import { versions } from "./passport";
import { transition } from "../../domain/suppliers/profile";
import { z } from "zod";
export const withdrawal = { published: null, optIn: false, private: true, lifecycle: "ACTIVE_PRIVATE" };
export async function publication(c: Context, v: number, a: Record<string, unknown>) {
  const p = await current(c, v);
  const action = z.enum(["publish", "unpublish"]).parse(a.action);
  const lifecycle = transition(p.lifecycle, action);
  ensure(lifecycle, 422);
  if (action === "unpublish") return advance(c, p, "Passport unpublished", withdrawal);
  ensure(p.business.visibility === "MARKETPLACE_VISIBLE" && a.approved === true);
  const [saved] = await versions(c, p);
  ensure(saved?.version === v && saved.view.claims.length > 0, 422);
  return advance(c, p, "Approved passport published", {
    lifecycle,
    published: v,
    optIn: true,
    private: false,
  });
}
