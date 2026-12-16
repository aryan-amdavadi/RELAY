import { type Passport, atDate, choices, changed, preferences } from "@/domain/suppliers/passport";
import type { PortalContext } from "@/domain/suppliers/profile";
import { generate, versions } from "@/server/services/passport";
import type { Context } from "@/server/services/access";
import type { Profile } from "@/server/services/portal";
import { Form } from "./Form";
import { Print } from "./Print";
export function Summary({ view }: { view: Passport }) {
  const v = atDate(view, new Date());
  return (
    <section className="panel block-pad printable">
      <h2>
        {v.name} · Passport {v.revision}
      </h2>
      <p>{v.description}</p>
      <small>
        Updated {v.updated} · Supplier declarations. No certification, quotation or guaranteed capacity.
        Verification labels reflect local simulations only.
      </small>
      {v.contact && <p>{v.contact}</p>}
      {v.coverage && (
        <p>
          {Object.entries(v.coverage)
            .filter(([, value]) => value && value !== "Unknown")
            .map(([k, v]) => k + " · " + v)
            .join(" / ")}
        </p>
      )}
      {!!v.regions.length && <p>Service regions · {v.regions.join(", ")}</p>}
      {!!v.machines.length && <p>Equipment types · {v.machines.join(", ")}</p>}
      {!v.claims.length && <p>No active capabilities marked for marketplace visibility.</p>}
      {v.claims.map((r, i) => (
        <div key={i} className="entry">
          <h3>
            {r.name} · {r.support}
          </h3>
          <p>
            {r.category} / {r.process} · {r.execution} · {r.fresh}
          </p>
          <p>
            Products · {r.products.join(", ") || "Unknown"} · Materials ·{" "}
            {r.materials.join(", ") || "Unknown"}
          </p>
          <p>
            {r.min ?? "?"} – {r.max ?? "?"} {r.unit} · {r.availability} · {r.lead || "Lead time unknown"}
          </p>
          <p>
            Customization · {r.customization.join(", ") || "Unknown"} · Personalization{" "}
            {r.personalization}
          </p>
          <p>
            Excludes · {r.limits.join(", ") || "Unknown"} · Conditions · {r.conditions || "Unknown"}
          </p>
          {r.evidence.map((e, j) => (
            <small key={j}>
              {e.scope} · {e.state} · Recheck by {e.until}
            </small>
          ))}
        </div>
      ))}
      <Print value={v} name="passport" />
    </section>
  );
}
export async function passportPanel(
  c: Context,
  p: Profile,
  ctx: PortalContext,
  q: Record<string, string>,
) {
  const options = preferences.parse(choices.filter((k) => q[k] === "on"));
  const { publicView, snapshot } = await generate(c, p, options);
  const history = await versions(c, p);
  return (
    <>
      <section className="panel block-pad">
        <h2>Private Capability Passport</h2>
        <p>
          Private information includes administrative, equipment and evidence details. Keep the export
          confidential.
        </p>
        <details>
          <summary>Inspect private record</summary>
          <pre className="whitespace-pre-wrap break-all">{JSON.stringify(snapshot, null, 2)}</pre>
        </details>
        <Print value={snapshot} name="private" />
        <h3>Buyer preview</h3>
        <p>
          Only active marketplace claims appear. Optional fields are excluded until selected. Machines
          show equipment types only.
        </p>
        <form className="tools">
          <input type="hidden" name="tab" value="passport" />
          {choices.map((k) => (
            <label key={k}>
              <input name={k} type="checkbox" defaultChecked={options.includes(k)} />
              {k}
            </label>
          ))}
          <button className="outline">Refresh preview</button>
        </form>
      </section>
      <Summary view={publicView} />
      <Form ctx={ctx} action="passport" extra={{ options }} button="Save preview as private revision" />
      <section className="panel block-pad">
        <h2>Saved revisions</h2>
        {p.published ? (
          <>
            <p>Published revision {p.published}. Withdrawal cannot recall downloaded copies.</p>
            <Form ctx={ctx} action="unpublish" button="Unpublish now" />
          </>
        ) : (
          <p>
            Private · To publish, set profile and claim audiences to marketplace, activate a claim and
            save a preview.
          </p>
        )}
        {history[0]?.version === p.version &&
          p.business.visibility === "MARKETPLACE_VISIBLE" &&
          history[0].view.claims.length > 0 && (
            <section className="block-pad">
              <h3>Final review · revision {p.version}</h3>
              <Summary view={history[0].view} />
              <Form
                ctx={ctx}
                action="publish"
                extra={{ approved: true }}
                button="Publish approved revision"
              >
                <label>
                  <input type="checkbox" required /> I approve this saved revision for authenticated
                  buyers.
                </label>
              </Form>
            </section>
          )}
        {history.map((r, i) => (
          <details key={r.version}>
            <summary>
              Revision {r.version} · {r.created.toISOString()}
            </summary>
            {history[i + 1] && (
              <p>Changed since previous · {changed(r.view, history[i + 1].view).join(", ")}</p>
            )}
            <Summary view={r.view} />
          </details>
        ))}
      </section>
    </>
  );
}
