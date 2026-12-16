import "server-only";
import type { Context } from "../services/access";
import { ensure } from "../services/access";
import { fingerprint } from "../intelligence/dna";
export type Envelope = {
  id: string;
  revision: number;
  recipient: string;
  approval: string;
  digest: string;
  deadline: string | null;
};
export type Provider = {
  channel: "INTERNAL_MARKETPLACE" | "SYNTHETIC";
  deliver(c: Context, e: Envelope): Promise<string>;
};
export const token = (e: Envelope) => fingerprint(["INTERNAL_MARKETPLACE", e]);
export const internal: Provider = {
  channel: "INTERNAL_MARKETPLACE",
  async deliver(c, e) {
    const {
      rows: [m],
    } = await c.db.query<{ id: string }>(
      `insert into inquiry_delivery(inquiry,revision,actor,recipient,channel,approval,token,status,attempts)
 select i.id,i.revision,$1,i.recipient,a.channel,a.id,$2,'DELIVERED',1 from inquiry i join inquiry_approval a on a.inquiry=i.id and a.revision=i.revision
 where i.id=$3 and i.org=$4 and i.revision=$5 and i.recipient=$6 and i.state='APPROVED' and a.actor=$1 and a.id=$7 and a.digest=$8 returning id`,
      [c.uid, token(e), e.id, c.org, e.revision, e.recipient, e.approval, e.digest],
    );
    ensure(m, 409);
    await c.db.query(
      `update inquiry set sent=revision,active=false,draft=null,state='DISPATCHED',deadline=$2,opened=null,version=version+1,updated=now() where id=$1`,
      [e.id, e.deadline],
    );
    return m.id;
  },
};
