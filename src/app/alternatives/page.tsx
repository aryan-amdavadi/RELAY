import { privatePage } from "@/features/workspaces/Shell";
import { Finder } from "@/features/alternatives/Finder";
import { alternatives } from "@/server/alternatives/service";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ brief?: string; plan?: string; simulation?: string }>;
}) {
  const p = await searchParams;
  return privatePage("Alternative Finder", async (c, scope) => {
    const initial = await alternatives(c, {
      operation: "open",
      source: {
        id: p.brief,
        head: Number(p.plan),
        simulation: p.simulation ? Number(p.simulation) : undefined,
      },
    });
    return <Finder key={initial.stamp} scope={scope} initial={initial} />;
  });
}
