import { privatePage } from "@/features/workspaces/Shell";
import { Form } from "@/features/suppliers/Form";
import { assignments } from "@/server/services/review";
import { decisions } from "@/domain/evidence/review";
import "../supplier/supplier.css";
export default function Page() {
  return privatePage("Synthetic reviewer desk", async (c, s) => {
    const rows = await assignments(c);
    return (
      <div className="supply">
        <p>
          Local simulation only. Decisions apply to the stated claim through the attachment expiry.
          Inspect the file before deciding.
        </p>
        {!rows.length && <p>No evidence assigned.</p>}
        {rows.map((r) => (
          <section className="panel block-pad" key={r.id}>
            <h2>
              {r.name} · {r.process}
            </h2>
            <b>
              {r.scope} · {r.review}
            </b>
            <small>Expires {r.expires.toISOString()}</small>
            <a href={"/api/evidence?review=1&org=" + s.org + "&id=" + r.id}>Examine attachment</a>
            <Form
              ctx={{ ...s, version: r.version }}
              action="review"
              extra={{ id: r.id }}
              fields={[
                ["decision", "Claim decision", decisions],
                ["reason", "Reason", "text", true],
                ["examined", "Evidence examined", ["No", "Yes"]],
              ]}
              button="Record synthetic decision"
            />
          </section>
        ))}
      </div>
    );
  });
}
