import { Semantic } from "@/features/intelligence/Semantic";
import { privatePage } from "@/features/workspaces/Shell";
import { Summary } from "@/features/suppliers/Passport";
import { discover, filters } from "@/server/services/discovery";
import "../supplier/supplier.css";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const raw = await searchParams;
  return privatePage("Discover suppliers", async (c, scope) => {
    const parsed = filters.safeParse(raw);
    if (!parsed.success)
      return (
        <p>
          Check the quantity and unit or other filters. <a href="/suppliers">Reset search</a>
        </p>
      );
    const q = parsed.data;
    const { results, more } = await discover(c, q);
    const options = {
      unit: filters.shape.unit.unwrap().options,
      support: filters.shape.support.unwrap().options,
      evidence: filters.shape.evidence.unwrap().options,
      availability: filters.shape.availability.unwrap().options,
      freshness: filters.shape.freshness.unwrap().options,
    };
    const url = (page: number) => "/suppliers?" + new URLSearchParams({ ...raw, page: String(page) });
    return (
      <div className="supply">
        <Semantic scope={scope} />
        <section className="panel block-pad">
          <h2>Published capabilities</h2>
          <a href="/supplier-demo">Explore a separate fictional supplier network ↗</a>
          <p>
            Authenticated catalog · Supplier declarations only. Results are neither confirmed quotes nor
            guarantees.
          </p>
          <p className="muted">
            Name matches part of a business name. Other terms match exact labels on a single claim.
            Quantity requires a unit and both limits. Product, quantity, material and customization
            filters exclude conditional, unknown and outdated claims.
          </p>
          <form className="supply-form">
            {(
              [
                "name",
                "category",
                "process",
                "product",
                "material",
                "region",
                "customization",
                "quantity",
              ] as const
            ).map((k) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <input
                  name={k}
                  defaultValue={q[k]}
                  type={k === "quantity" ? "number" : "text"}
                  maxLength={140}
                />
              </label>
            ))}
            {Object.entries(options).map(([k, values]) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1)}
                <select name={k} defaultValue={raw[k] ?? ""}>
                  {values.map((v) => (
                    <option value={v} key={v}>
                      {v || "Any"}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <div className="tools">
              <button className="solid">Search capabilities</button>
              <a href="/suppliers">Reset filters</a>
            </div>
          </form>
        </section>
        <p>
          Page {q.page} · {results.length} results here ·{" "}
          {Object.entries(q)
            .filter(([k, v]) => k !== "page" && v)
            .map(([k, v]) => k + " = " + v)
            .join(" · ") || "All published suppliers"}
        </p>
        {!results.length && (
          <p>No published suppliers match. Unknown information does not establish compatibility.</p>
        )}
        {results.map((r, i) => (
          <details className="panel block-pad" key={i}>
            <summary>
              {r.name} · {r.claims.length} claims · Inspect passport
            </summary>
            <Summary view={r} />
          </details>
        ))}
        <div className="tools">
          {q.page > 1 && <a href={url(q.page - 1)}>Previous</a>}
          {more && <a href={url(q.page + 1)}>Next page</a>}
        </div>
      </div>
    );
  });
}
