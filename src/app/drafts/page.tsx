import { privatePage } from "@/features/workspaces/Shell";
import { Library } from "@/features/workspaces/Library";
import { library } from "@/server/services/library";
export default function Page() {
  return privatePage("Drafts", async (c, scope) => (
    <Library
      scope={scope}
      drafts={true}
      initial={await library(c, {
        type: "list",
        query: "",
        page: 1,
        status: "DRAFT",
        category: "",
        sort: "updated",
      })}
    />
  ));
}
