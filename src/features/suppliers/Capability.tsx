import { Supplier } from "../intelligence/Supplier";
import { Compile } from "./Compile";
import { compile } from "@/domain/capabilities/compiler";
import { Form, type Field } from "./Form";
import type { Claims } from "@/server/services/claims";
import { taxonomy, units, materials } from "@/domain/capabilities/taxonomy";
import { visibility, type PortalContext } from "@/domain/suppliers/profile";
const choices = ["UNKNOWN", "SUPPORTED", "UNSUPPORTED", "CONDITIONAL"];
export const editor: Field[] = [
  ["name", "Capability name", "text", true],
  [
    "taxonomy",
    "Review process mapping",
    {
      custom: "Custom · unmapped",
      ...Object.fromEntries(taxonomy.map((t) => [t.id, t.category + " / " + t.name])),
    },
  ],
  ["status", "Claim status", ["DRAFT", "ACTIVE"]],
  ["visibility", "Capability audience", visibility.options],
  ["support", "Process support", choices],
  ["description", "Description"],
  ["products", "Product types"],
  ["materials", "Supported materials", "text", false, "Rigid board, Kraft paper"],
  ["variant", "Material family and variant"],
  ["thickness", "Thickness (mm)"],
  ["gsm", "Paper weight (g/m²)"],
  ["finish", "Finish"],
  ["color", "Colour"],
  ["recycled", "Recycled content claim"],
  ["certification", "Certification claim"],
  ...["Length", "Width", "Height"].flatMap(
    (d) =>
      [
        ["min" + d, "Minimum " + d + " (mm)"],
        ["max" + d, "Maximum " + d + " (mm)"],
      ] as Field[],
  ),
  ["min", "Minimum quantity", "number"],
  ["max", "Maximum quantity", "number"],
  ["unit", "Quantity unit", units, true],
  ["customization", "Supported customization"],
  ["personalization", "Individual personalization", choices],
  ["quality", "Quality specifications"],
  ["tolerance", "Tolerance"],
  ["lead", "Lead time and basis"],
  ["setup", "Setup time"],
  ["capacity", "Capacity notes"],
  ["inputs", "Required materials"],
  ["output", "Produced output"],
  ["upstream", "Required processes"],
  ["downstream", "Supported successors"],
  ["execution", "Execution", ["UNKNOWN", "IN_HOUSE", "SUBCONTRACTED"]],
  ["regions", "Claim service regions"],
  ["conditions", "Conditions and order restrictions"],
  ["exclusions", "Explicit exclusions"],
  ["expiry", "Expires at start of day (UTC)", "date"],
];
export function Capability({ ctx, items }: { ctx: PortalContext; items: Claims }) {
  return (
    <>
      <Compile ctx={ctx} editor={editor} />
      <section className="panel block-pad">
        <h2>Capabilities</h2>
        <p>
          Use comma-separated lists. Leave unknown limits blank. Conditional support requires conditions.
          Custom mappings stay local. Once the profile audience includes your team, active workspace-only
          claims share business name, description, process, materials and order limits with members.
        </p>
        <small>
          Material registry · {materials.join(" · ")}. Additional variants welcome. Certification and
          recycled content are declarations.
        </small>
        <details>
          <summary>Add capability manually</summary>
          <Form ctx={ctx} fields={editor} action="claim" button="Save capability" />
        </details>
      </section>
      {items.map((r) => (
        <section className="panel block-pad" key={r.id}>
          {r.spec.source && (
            <details>
              <summary>Original source and extraction</summary>
              <p>{r.spec.source}</p>
              {compile(r.spec.source).facts.map((f) => (
                <p key={f.field + f.start + f.value}>
                  {f.field} · {f.start}–{f.end} · {f.text}
                </p>
              ))}
            </details>
          )}
          <h3>
            {r.process} · v{r.version}
          </h3>
          <p>
            {r.spec.status} · {r.spec.support} · {r.spec.visibility}
          </p>
          <small>
            {r.min ?? "?"} – {r.max ?? "?"} {r.unit} · {r.spec.materials || "Materials unknown"}
          </small>
          <Supplier ctx={ctx} id={r.id} version={r.version} spec={r.spec} />
          <details>
            <summary>Review or edit specification</summary>
            <Form
              ctx={ctx}
              action="claim"
              fields={editor}
              values={r.spec}
              extra={{ id: r.id }}
              button="Save new revision"
            />
          </details>
          {r.version > 1 && (
            <details>
              <summary>Restore previous specification as private draft</summary>
              {Array.from({ length: r.version - 1 }, (_, i) => (
                <Form
                  key={i}
                  ctx={ctx}
                  action="restore"
                  extra={{ id: r.id, revision: i + 1 }}
                  button={"Restore v" + (i + 1)}
                />
              ))}
            </details>
          )}
        </section>
      ))}
    </>
  );
}
