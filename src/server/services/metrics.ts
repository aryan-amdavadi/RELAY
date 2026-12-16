import "server-only";
import { type Context, ensure } from "./access";
import { manager } from "../../domain/workspaces/policy";
export async function metrics(c: Context, id: string) {
  ensure(!c.personal && manager(c.role));
  const args = [c.org, id];
  const {
    rows: [counts],
  } = await c.db.query<{
    active: number;
    draft: number;
    review: number;
    expiring: number;
    declarations: number;
  }>(
    `select
count(*) filter(where spec->>'status'='ACTIVE')::int active,
count(*) filter(where spec->>'status'='DRAFT')::int draft,
count(*) filter(where expires<=now() or observed<now()-interval '90 days')::int review,
(select count(*)::int from evidence e join capability k on e.org=k.org and e.capability=k.id where k.org=$1 and k.profile=$2 and e.expires between now() and now()+interval '14 days') expiring,
(select count(*)::int from availability_window where org=$1 and profile=$2) declarations
from capability where org=$1 and profile=$2`,
    args,
  );
  const { rows } = await c.db.query<{ kind: string; created: Date; id: string }>(
    "select id,kind,created from activity where org=$1 and resource=$2 order by created desc,id limit 30",
    args,
  );
  return { counts, rows };
}
