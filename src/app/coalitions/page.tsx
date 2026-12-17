import { privatePage } from "@/features/workspaces/Shell";
import { Planner } from "@/features/coalition/Planner";
import { resource } from "@/server/services/authorization";
import { ensure } from "@/server/services/access";
export default async function Page({ searchParams }: { searchParams: Promise<{ brief?: string }> }) {
  const { brief } = await searchParams;
  return privatePage("Coalition planning", async (c, scope) => {
    ensure(brief, 404);
    const r = await resource(c, brief);
    ensure(r.status === "CONFIRMED", 409);
    return <Planner scope={scope} key={brief + scope.org} id={brief} />;
  });
}
