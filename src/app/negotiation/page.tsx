import { privatePage } from "@/features/workspaces/Shell";
import { Desk } from "@/features/negotiation/Desk";
import { negotiation } from "@/server/negotiation/service";
import { source } from "@/domain/negotiation/contracts";
import { ensure } from "@/server/services/access";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const q = await searchParams;
  return privatePage("Negotiation intelligence", async (c, scope) => {
    const ref = source.safeParse({
      brief: q.brief,
      inquiry: q.inquiry,
      revision: Number(q.revision),
      number: Number(q.number),
    });
    ensure(ref.success, 404);
    const initial = await negotiation(c, { source: ref.data, operation: "open" });
    return <Desk scope={scope} initial={initial} key={initial.stamp} />;
  });
}
