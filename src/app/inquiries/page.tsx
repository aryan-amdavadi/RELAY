import { privatePage } from "@/features/workspaces/Shell";
import { Desk } from "@/features/scout/Desk";
import { view } from "@/server/scout/desk";
import { inbox } from "@/server/scout/inbox";
import { manager } from "@/domain/workspaces/policy";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; side?: string; page?: string; search?: string; status?: string }>;
}) {
  const p = await searchParams;
  return privatePage("Inquiries", async (c, scope) => {
    const supplier = !c.personal && manager(c.role),
      side = supplier && p.side === "supplier" ? "supplier" : "buyer";
    const page = Number(p.page ?? 0);
    const list = await inbox(c, { side, page, search: p.search, status: p.status });
    const data = p.id ? await view(c, { id: p.id, side }) : null;
    return (
      <Desk
        scope={scope}
        supplier={supplier}
        side={side}
        page={page}
        list={list}
        data={data}
        search={p.search ?? ""}
        status={p.status ?? ""}
      />
    );
  });
}
