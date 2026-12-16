import { proofStatus } from "@/domain/evidence/freshness";
import { Upload } from "./Upload";
import type { PortalContext } from "@/domain/suppliers/profile";
import type { Inventory } from "@/server/services/resources";
import type { proofs } from "@/server/services/vault";
export function Vault({
  ctx,
  stock,
  rows,
}: {
  ctx: PortalContext;
  stock: Inventory;
  rows: Awaited<ReturnType<typeof proofs>>;
}) {
  return (
    <section className="panel block-pad">
      <h2>Evidence vault</h2>
      <p>
        Private attachments · Use synthetic 8-bit PNG scans only, up to 2 MiB and four megapixels. Files
        are not malware scanned. Authorized local reviewers may inspect assigned claims.
      </p>
      {stock.items.length ? (
        <Upload
          ctx={ctx}
          items={Object.fromEntries(stock.items.map((i) => [i.id, i.process]))}
          machines={Object.fromEntries(stock.resources.map((m) => [m.id, m.name]))}
        />
      ) : (
        <p>Add a capability first.</p>
      )}
      {rows.map((r) => (
        <div className="entry" key={r.id}>
          <b>{r.scope}</b>
          <span>
            {r.metadata.type} · {r.review} · {proofStatus(r, new Date()).state} ·{" "}
            {proofStatus(r, new Date()).fresh}
          </span>
          <small>
            Evidence {r.id} · Expires {r.expires.toISOString()} · v{r.revision}
          </small>
          <a href={"/api/evidence?org=" + ctx.org + "&id=" + r.id}>Download private attachment</a>
        </div>
      ))}
    </section>
  );
}
