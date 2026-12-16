import type { Scope } from "../workspaces/client";
import type { view } from "../../server/scout/desk";
export type View = Awaited<ReturnType<typeof view>>;
export async function call<T>(scope: Scope, action: string, data: unknown): Promise<T> {
  const res = await fetch("/api/scout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...scope, action, data }),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Communication limit reached."
        : res.status === 409
          ? "This record changed or is no longer eligible. Refresh before retrying."
          : res.status === 422
            ? "Check the answers, disclosure options and dates."
            : res.status === 403 || res.status === 404
              ? "Workspace or recipient unavailable. Check permissions and supplier participation."
              : "Could not complete this action. Refresh and retry.",
    );
  return res.json();
}
export const url = (id: string, supplier = false) =>
  "/inquiries?" + new URLSearchParams({ id, side: supplier ? "supplier" : "buyer" });
export type Act = (action: string, extra?: object) => Promise<void>;
