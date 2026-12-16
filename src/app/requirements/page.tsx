import { privatePage } from "@/features/workspaces/Shell";
import { Library } from "@/features/workspaces/Library";
import { library } from "@/server/services/library";
export default function Page() {
  return privatePage("My requirements", async (c, scope) => (
    <Library
      scope={scope}
      drafts={false}
      initial={await library(c, {
        type: "list",
        query: "",
        page: 1,
        status: "",
        category: "",
        sort: "updated",
      })}
    />
  ));
}
