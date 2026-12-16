import { privatePage, Events } from "@/features/workspaces/Shell";
import { feed } from "@/server/services/summary";
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw >= 1 && raw < 100000 ? raw : 1;
  return privatePage("Activity", async (c) => {
    const rows = await feed(c, 21, (page - 1) * 20);
    return (
      <section className="panel block-pad">
        <h2>Workspace activity</h2>
        <Events rows={rows.slice(0, 20)} />
        <div className="tools">
          {page > 1 && <a href={"?page=" + (page - 1)}>Previous</a>}Page {page}
          {rows.length > 20 && <a href={"?page=" + (page + 1)}>Next</a>}
        </div>
      </section>
    );
  });
}
