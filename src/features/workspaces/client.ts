export type Scope = { org: string; actor: string };
export class Failure extends Error {
  constructor(readonly status: number) {
    super(
      status === 400
        ? "Check your password."
        : status === 409
          ? "A newer version exists. Review it before saving."
          : status === 401
            ? "Session expired. Sign in again in another tab and retry."
            : status === 403 || status === 404
              ? "Workspace or permission changed. Reload before continuing."
              : status === 422
                ? "Check the details and resolve required questions."
                : "Could not save. Please retry.",
    );
  }
}
export async function perform<T = unknown>(scope: Scope, action: object): Promise<T> {
  const r = await fetch("/api/workspace", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...scope, action }),
  });
  if (!r.ok) throw new Failure(r.status);
  return r.json();
}
export const message = (error: unknown) =>
  error instanceof Failure ? error.message : "Connection interrupted. Retry when online.";
export type Saved = { record: { id: string; version: number; updatedAt: string }; text: string };
