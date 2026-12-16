import { internalCatalog } from "@/server/services/publication";
import { manager } from "@/domain/workspaces/policy";
import { privatePage } from "@/features/workspaces/Shell";
import { profile } from "@/server/services/portal";
import { Onboard } from "@/features/suppliers/Onboard";
import { Form } from "@/features/suppliers/Form";
import { desk } from "@/features/suppliers/Desk";
import "./supplier.css";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams;
  const { step, tab } = q;
  return privatePage("Supplier workspace", async (c, s) => {
    if (c.personal) return <a href="/team">Create an organization in Team to start supplying →</a>;
    if (!manager(c.role)) {
      const rows = await internalCatalog(c);
      return (
        <section className="panel block-pad">
          <h2>Workspace declarations</h2>
          {!rows.length ? (
            <p>No capabilities shared with this team.</p>
          ) : (
            <>
              <p>
                {rows[0].name} · {rows[0].description}
              </p>
              {rows.map((r, i) => (
                <div key={i} className="entry">
                  {r.process} · {r.expires && r.expires <= new Date() ? "EXPIRED" : r.support}
                  <small>
                    {r.min ?? "?"}–{r.max ?? "?"} {r.unit} ·{" "}
                    {r.materials.join(", ") || "Materials unknown"}
                  </small>
                </div>
              ))}
            </>
          )}
        </section>
      );
    }
    const p = await profile(c);
    const ctx = { ...s, version: p?.version ?? 0 };
    if (p?.lifecycle === "SUSPENDED") return <p>Publication suspended. Contact the local reviewer.</p>;
    if (p?.lifecycle === "ARCHIVED") return <Form ctx={ctx} action="reopen" button="Reopen as draft" />;
    if (!p || p.lifecycle === "DRAFT" || tab === "profile") return <Onboard ctx={ctx} p={p} at={step} />;
    return desk(c, ctx, p, q);
  });
}
