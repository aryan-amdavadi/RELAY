import { privatePage } from "@/features/workspaces/Shell";
import { Simulator } from "@/features/simulation/Simulator";
import { resolve } from "@/server/simulation/source";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ brief?: string; plan?: string }>;
}) {
  const p = await searchParams;
  return privatePage("Fulfillment simulation", async (c, scope) => {
    const { ref } = await resolve(c, { id: p.brief, head: Number(p.plan) });
    return <Simulator scope={scope} source={ref} key={scope.org + ref.id + ref.head} />;
  });
}
