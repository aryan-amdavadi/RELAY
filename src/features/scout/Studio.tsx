import { Declaration, readDeclaration } from "../coalition/Declaration";
import { previewPrice } from "../../domain/pricing/preview";
import { PricingFields, readTerms } from "../pricing/Terms";
import { useState } from "react";
import { states, type Reply, response } from "../../domain/scout/answers";
import { quote, arithmetic } from "../../domain/scout/quote";
import { breakdown } from "../../domain/scout/disclosure";
import type { View, Act } from "./client";
const fields = ["unitPrice", ...breakdown, "optional", "total", "production", "transit"] as const;
const dates = ["earliest", "latest", "validUntil"] as const;
export function Studio({ d, act }: { d: View; act: Act }) {
  const [preview, show] = useState<Reply>(),
    [error, set] = useState("");
  const saved = (d.draft ?? d.current?.payload) as Reply | undefined;
  const q = saved?.quote,
    b = d.visible.fields;
  const [request] = useState(() => crypto.randomUUID());
  return (
    <form
      onChange={() => {
        show(undefined);
        set("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const value = (k: string) => String(f.get(k) ?? "");
        try {
          const answers = d.visible.questions.map((a) => ({
            id: a.id,
            state: value(a.id),
            value: value(a.id + ".value"),
            condition: value(a.id + ".condition"),
            evidence: value(a.id + ".evidence"),
          }));
          const commercial = f.has("include")
            ? quote.parse({
                terms: readTerms(f, Object.fromEntries(fields.map((k) => [k, value(k)]))),
                line: b.product,
                unit: b.unit,
                quantity: b.quantity,
                currency: b.currency,
                ...Object.fromEntries(fields.map((k) => [k, value(k) ? Number(value(k)) : null])),
                ...Object.fromEntries(dates.map((k) => [k, value(k) || null])),
                taxIncluded: value("taxIncluded"),
                shippingIncluded: value("shippingIncluded"),
                conditions: value("conditions"),
                exclusions: value("exclusions"),
              })
            : undefined;
          const data = response.parse({
            answers,
            ...(d.visible.coalition ? { declaration: readDeclaration(f) } : {}),
            limitations: value("limitations"),
            validThrough: value("validThrough") || null,
            quote: commercial,
          });
          const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
          if (action === "preview") {
            show(data);
            return;
          }
          if (action === "submit" && (!preview || JSON.stringify(preview) !== JSON.stringify(data)))
            return;
          await act("respond", { operation: action, request, data });
        } catch {
          set("Check conditions, dates and nonnegative whole amounts.");
        }
      }}
    >
      <h2>Response studio</h2>
      {d.visible.coalition && <Declaration saved={saved?.declaration} day={d.visible.coalition.day} />}
      <p>
        Supplier declaration only. Leave unknown answers blank. Give dates as YYYY-MM-DD and ranges as
        start/end. Amounts in {b.currency} minor units.
      </p>
      {d.visible.questions.map((a) => {
        const s = saved?.answers.find((x) => x.id === a.id);
        return (
          <fieldset key={a.id}>
            <legend>{a.prompt}</legend>
            <div className="sg">
              <label>
                {a.category} status
                <select name={a.id} defaultValue={s?.state ?? "UNKNOWN"}>
                  {states.map((k) => (
                    <option key={k} value={k}>
                      {k.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {a.category} answer · {a.kind}
                {a.kind === "BOOLEAN" ? " (yes/no)" : a.kind === "QUANTITY" ? " (" + b.unit + ")" : ""}
                <input name={a.id + ".value"} defaultValue={s?.value} maxLength={300} />
              </label>
              <label>
                Conditions
                <input name={a.id + ".condition"} defaultValue={s?.condition} />
              </label>
              <label>
                Evidence reference
                <select name={a.id + ".evidence"} defaultValue={s?.evidence}>
                  <option value="">None</option>
                  <option>Published option</option>
                </select>
              </label>
            </div>
          </fieldset>
        );
      })}
      <label>
        Limitations
        <input name="limitations" defaultValue={saved?.limitations} />
      </label>
      <label>
        Response valid through (UTC)
        <input type="date" name="validThrough" defaultValue={saved?.validThrough ?? ""} />
      </label>
      <details open={!!q}>
        <summary>Nonbinding quotation draft</summary>
        <label>
          <input type="checkbox" name="include" defaultChecked={!!q} /> Include quotation for{" "}
          {b.quantity} {b.unit} · {b.product}
        </label>
        <p>
          Blank means unknown. Enter zero only if confirmed free. Enter charges separately, including tax
          and shipping. Optional charges excluded from total.
        </p>
        <div className="sg">
          {fields.map((k) => (
            <label key={k}>
              {k} {["transit", "production"].includes(k) ? "days" : "(" + b.currency + " minor units)"}
              <input name={k} type="number" min={0} defaultValue={q?.[k] ?? ""} />
            </label>
          ))}
          {dates.map((k) => (
            <label key={k}>
              {k}
              <input type="date" name={k} defaultValue={q?.[k] ?? ""} />
            </label>
          ))}
          {(["taxIncluded", "shippingIncluded"] as const).map((k) => (
            <label key={k}>
              {k}
              <select name={k} defaultValue={q?.[k]}>
                <option>UNKNOWN</option>
                <option>YES</option>
                <option>NO</option>
              </select>
            </label>
          ))}
          <label>
            Supplier conditions
            <input name="conditions" defaultValue={q?.conditions} />
          </label>
          <label>
            Exclusions
            <input name="exclusions" defaultValue={q?.exclusions} />
          </label>
        </div>
        <PricingFields saved={q?.terms} />
      </details>
      <div className="tools">
        <button className="outline" value="save">
          Save response draft
        </button>
        <button className="outline" value="preview">
          Preview response
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <section>
          <h3>Review response</h3>
          <p>
            Still open ·{" "}
            {preview.answers
              .filter((a) => a.state !== "CONFIRMED_BY_SUPPLIER")
              .map((a) => a.id)
              .join(", ") || "None marked"}
          </p>
          <pre>{JSON.stringify(preview, null, 2)}</pre>
          {preview.quote && (
            <pre>
              {JSON.stringify(
                preview.quote.terms
                  ? previewPrice(preview.quote, b.destinations, new Date().toISOString())
                  : arithmetic(preview.quote, new Date().toISOString().slice(0, 10)),
                null,
                2,
              )}
            </pre>
          )}
          <button className="solid" value="submit">
            Submit response revision
          </button>
        </section>
      )}
    </form>
  );
}
