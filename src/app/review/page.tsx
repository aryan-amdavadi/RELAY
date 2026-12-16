import { privatePage } from "@/features/workspaces/Shell";
import { Form } from "@/features/suppliers/Form";
import { assignments, moderationQueue } from "@/server/services/review";
import { decisions } from "@/domain/evidence/review";
import "../supplier/supplier.css";
export default function Page() {
  return privatePage("Synthetic reviewer desk", async (c, s) => {
    const rows = await assignments(c);
    const suppliers = await moderationQueue(c);
    return (
      <div className="supply">
        <p>
          Local simulation only. Decisions apply to the stated claim through the attachment expiry.
          Inspect the file before deciding.
        </p>
        {suppliers.map((p) => (
          <section key={p.id} className="panel block-pad">
            <h2>
              {p.name} · {p.lifecycle}
            </h2>
            <p>{p.description}</p>
            <Form
              ctx={{ ...s, version: p.version }}
              action="moderate"
              extra={{ id: p.id }}
              fields={[
                ["claim", "Scope", { "": "Profile", ...p.claims }],
                ["decision", "Action", ["review", "dispute", "suspend", "reinstate"]],
                ["reason", "Decision reason", "text", true],
              ]}
              button="Record moderation decision"
            />
            <small>Disputing a capability suspends discovery. Reinstatement is private.</small>
            <details>
              <summary>Review history</summary>
              {p.history.map((h, i) => (
                <p key={i}>{h}</p>
              ))}
            </details>
          </section>
        ))}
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
