import "server-only";
import { z } from "zod";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { resource } from "../services/authorization";
import { manager } from "../../domain/workspaces/policy";
import type { Target } from "../../domain/scout/planning";
import type { Plan } from "../../domain/scout/builder";
import type { Preview } from "../../domain/scout/disclosure";
import { fingerprint } from "../intelligence/dna";
export type Thread = {
  scope: string;
  id: string;
  org: string;
  brief: string;
  number: number;
  actor: string;
  recipient: string;
  profile: string;
  publication: number;
  version: number;
  revision: number;
  sent: number;
  campaign: string;
  state: string;
  target: Target;
  response: number;
  active: boolean;
  draft: unknown;
  deadline: Date | null;
  opened: Date | null;
  blocked: boolean;
  updated: Date;
};
export type Snapshot = {
  binding?: import("../../domain/coalition/brief").Binding;
  plan: Plan;
  visible: Preview;
  preference: string;
  response: number;
};
export type Side = "buyer" | "supplier";
export const key = z.strictObject({ id: z.uuid(), version: z.int().positive() });
export type Key = z.infer<typeof key>;
export async function lock(c: Context, id: string, side: Side, version?: number) {
  const buyer = side === "buyer";
  if (!buyer) ensure(!c.personal && manager(c.role));
  const {
    rows: [r],
  } = await c.db.query<Thread>(
    `select i.* from inquiry i where i.id=$1 and ${buyer ? "i.org=$2" : `i.recipient=$2 and i.sent>0 and exists(select 1 from supplier s where s.id=i.profile and s.org=$2 and s.managed and s.lifecycle in ('ACTIVE_PRIVATE','PUBLISHED'))`} for update`,
    [z.uuid().parse(id), c.org],
  );
  ensure(r, 404);
  if (buyer) await resource(c, r.brief, version === undefined ? undefined : r.target.version);
  if (version !== undefined) ensure(r.version === version, 409);
  return r;
}
export async function snapshot(c: Context, r: Thread, revision = r.revision) {
  const {
    rows: [s],
  } = await c.db.query<{ dna: Snapshot; digest: string; disclosure: string }>(
    `select dna,digest,disclosure from inquiry_revision where inquiry=$1 and revision=$2`,
    [r.id, revision],
  );
  ensure(s && fingerprint(s.dna) === s.digest && fingerprint(s.dna.visible) === s.disclosure, 409);
  const p = s.dna.plan;
  ensure(
    p.id === r.id &&
      p.revision === revision &&
      p.org === r.org &&
      p.recipient === r.recipient &&
      p.publication === r.publication &&
      p.target.id === r.brief &&
      p.target.revision === r.number,
    409,
  );
  return s;
}
