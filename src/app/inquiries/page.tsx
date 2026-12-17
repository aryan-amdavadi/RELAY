import { privatePage } from "@/features/workspaces/Shell";
import { OfferReview } from "@/features/pricing/Review";
import { Desk } from "@/features/scout/Desk";
import { view, activity } from "@/server/scout/desk";
import { inbox } from "@/server/scout/inbox";
import { manager } from "@/domain/workspaces/policy";
import { notices } from "@/server/scout/notices";
import { getSettings } from "@/server/scout/preferences";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    offers?: string;
    only?: string;
    group?: string;
    activity?: string;
    notice?: string;
    id?: string;
    side?: string;
    page?: string;
    search?: string;
    exact?: string;
    status?: string;
  }>;
}) {
  const p = await searchParams;
  return privatePage("Inquiries", async (c, scope) => {
    const supplier = !c.personal && manager(c.role),
      side = supplier && p.side === "supplier" ? "supplier" : "buyer";
    if (p.offers && side === "buyer")
      return <OfferReview scope={scope} brief={p.offers} only={p.only} />;
    const page = Number(p.page ?? 0);
    const list = await inbox(c, {
      side,
      page,
      search: p.search,
      exact: p.exact === "1",
      status: p.status,
    });
    const data = p.id ? await view(c, { id: p.id, side }) : null;
    return (
      <Desk
        scope={scope}
        activity={
          side === "buyer" && !data && p.group
            ? await activity(c, p.group, Number(p.activity ?? 0))
            : null
        }
        config={await getSettings(c)}
        noticePage={Number(p.notice ?? 0)}
        notices={await notices(c, Number(p.notice ?? 0))}
        supplier={supplier}
        side={side}
        page={page}
        list={list}
        data={data}
        exact={p.exact === "1"}
        search={p.search ?? ""}
        status={p.status ?? ""}
      />
    );
  });
}
