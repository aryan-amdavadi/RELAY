import { privatePage } from "@/features/workspaces/Shell";
import { dashboard } from "@/server/intelligence/dashboard";
import { Settings } from "@/features/intelligence/Settings";
export default function Page() {
  return privatePage("Intelligence", async (c, scope) => (
    <Settings scope={scope} info={await dashboard(c)} />
  ));
}
