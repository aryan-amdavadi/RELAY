import { steps, complete, visibility, type PortalContext } from "@/domain/suppliers/profile";
import type { Profile } from "@/server/services/portal";
import { Form, type Field } from "./Form";
const fields: Field[][] = [
  [
    ["name", "Business display name", "text", true, "Example Studio"],
    ["description", "Business description", "text", true],
    ["type", "Business type", "text", true, "Manufacturer"],
    ["admin", "Private administrative contact", "text", true],
    ["legal", "Legal name · private"],
    ["year", "Year established", "number"],
    ["website", "Website", "url"],
    ["contact", "Public business contact"],
    ["languages", "Languages"],
  ],
  [
    ["base", "Operating location", "text", true],
    ["country", "Service country"],
    ["state", "Service state"],
    ["city", "Service city"],
    ["postal", "Service postal code"],
    ["regionCode", "Service region identifier"],
    ["pickup", "Pickup", ["Unknown", "Yes", "No"]],
    ["localDelivery", "Local delivery", ["Unknown", "Yes", "No"]],
    ["domestic", "Domestic shipping", ["Unknown", "Yes", "No"]],
    ["international", "International shipping", ["Unknown", "Yes", "No"]],
    ["areas", "Service regions", "text", true, "Ahmedabad, Surat"],
    ["hours", "Operating hours"],
  ],
  [
    ["category", "Business categories", "text", true],
    ["products", "Products and services", "text", true],
    ["preferred", "Preferred procurement categories"],
  ],
  [["operations", "Processes", "text", true, "Board cutting, assembly"]],
  [
    ["orders", "Order sizes", "text", true, "100–500 boxes"],
    ["output", "Typical production"],
  ],
  [
    ["options", "Customization methods"],
    ["limits", "Known limitations"],
  ],
  [["proof", "Evidence notes · private", "textarea"]],
  [["visibility", "Profile audience", visibility.options, true]],
];
export function Onboard({ ctx, p, at }: { ctx: PortalContext; p: Profile | null; at?: string }) {
  const step = at && /^\d$/.test(at) ? Math.min(Number(at), p?.step ?? 0) : (p?.step ?? 0);
  const b = p?.business ?? {};
  return (
    <section className="panel block-pad supply">
      <div className="tools">
        <strong>Step {step + 1} of 9</strong>
        <progress value={step} max={8} />
        <small>{complete(b)}% of applicable information supplied</small>
      </div>
      <h2>{steps[step][0]}</h2>
      <p>{steps[step][1]}</p>
      {step < 8 ? (
        <>
          <small>* Required · Use synthetic business details for local testing.</small>
          <Form
            ctx={ctx}
            fields={fields[step]}
            values={b}
            action="step"
            extra={{ step }}
            button="Save and continue"
            next={"/supplier?tab=profile&step=" + (step + 1)}
          />
        </>
      ) : (
        <>
          {fields.map((group, i) => (
            <div className="entry" key={i}>
              <a href={"/supplier?tab=profile&step=" + i}>Edit {steps[i][0]} ↗</a>
              {group.map(
                ([k, title]) =>
                  b[k] && (
                    <p key={k}>
                      <small>{title}</small> · {b[k]}
                    </p>
                  ),
              )}
            </div>
          ))}
          {p?.lifecycle === "DRAFT" ? (
            <Form ctx={ctx} action="activate" button="Activate private supplier" next="/supplier" />
          ) : (
            <a href="/supplier">Back to overview</a>
          )}
        </>
      )}
      {step > 0 && <a href={"/supplier?tab=profile&step=" + (step - 1)}>Previous step</a>}
    </section>
  );
}
