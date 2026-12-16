import { privatePage } from "@/features/workspaces/Shell";
import { demos, demonstration } from "@/demo/supplier-fixtures";
import { Summary } from "@/features/suppliers/Passport";
import { Explorer } from "@/features/suppliers/Explorer";
import { projection } from "@/server/services/graph";
import "../supplier/supplier.css";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ process?: string; hide?: string }>;
}) {
  const q = await searchParams;
  return privatePage("Fictional supplier lab", async () => (
    <div className="supply">
      <p className="notice">
        Synthetic examples only. This catalog simulates publication in this page and never writes to the
        marketplace. Evidence and rates are fictional.
      </p>
      <a href="/intelligence-lab">Open synthetic intelligence lab →</a>
      <form className="tools">
        <label>
          Process
          <input name="process" defaultValue={q.process} />
        </label>
        <label>
          <input type="checkbox" name="hide" defaultChecked={!!q.hide} /> Simulate unpublishing studio B
        </label>
        <button className="solid">Refresh fictional catalog</button>
      </form>
      {demos.map((d, i) => {
        if (
          (q.hide && i === 1) ||
          !d.claims.some((s) => s.name.toLowerCase().includes(q.process?.toLowerCase() ?? ""))
        )
          return null;
        const { view, graph, gaps } = demonstration(i, new Date());
        return (
          <div className="supply" key={i}>
            <Summary view={view} />
            {!!gaps.length && <p>Missing process · {gaps.join(", ")}. No provider assigned.</p>}
            <Explorer {...projection(graph)} />
          </div>
        );
      })}
    </div>
  ));
}
