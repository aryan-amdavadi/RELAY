import { Capability } from "./Capability";
import { claims } from "@/server/services/claims";
import { Resources } from "./Resources";
import { inventory } from "@/server/services/resources";
import { Explorer } from "./Explorer";
import { graph, projection } from "@/server/services/graph";
import { Production } from "./Planning";
import { planning } from "@/server/services/planning";
import { Calendar } from "./Calendar";
import { Vault } from "./Vault";
import { proofs } from "@/server/services/vault";
import { passportPanel } from "./Passport";
import { Workflow } from "./Workflow";
import { dependencies } from "@/server/services/workflows";
import { Form } from "./Form";
import { complete, type PortalContext } from "@/domain/suppliers/profile";
import type { Profile } from "@/server/services/portal";
import type { Context } from "@/server/services/access";
import { metrics, reviewDue } from "@/server/services/metrics";
const tabs = [
  ["overview", "Overview"],
  ["profile", "Business profile"],
  ["capabilities", "Capabilities"],
  ["resources", "Production resources"],
  ["graph", "Capability Graph"],
  ["capacity", "Capacity"],
  ["calendar", "Availability calendar"],
  ["vault", "Evidence vault"],
  ["passport", "Capability Passport"],
  ["workflow", "Processes"],
  ["activity", "Activity"],
  ["settings", "Settings"],
];
export async function desk(c: Context, ctx: PortalContext, p: Profile, q: Record<string, string>) {
  const tab = q.tab || "overview";
  async function panel() {
    if (tab === "capabilities") return <Capability ctx={ctx} items={await claims(c, p)} />;
    if (tab === "resources") return <Resources ctx={ctx} stock={await inventory(c, p)} />;
    if (tab === "graph") {
      const view = projection(await graph(c, p));
      return (
        <>
          {view.truncated && <p>Showing the first 200 nodes and up to 400 relationships.</p>}
          <Explorer {...view} />
        </>
      );
    }
    if (tab === "capacity") return <Production ctx={ctx} plan={await planning(c, p)} />;
    if (tab === "calendar") return <Calendar ctx={ctx} plan={await planning(c, p)} start={q.start} />;
    if (tab === "vault")
      return <Vault ctx={ctx} stock={await inventory(c, p)} rows={await proofs(c, p)} />;
    if (tab === "passport") return passportPanel(c, p, ctx, q);
    if (tab === "workflow") return <Workflow ctx={ctx} data={await dependencies(c, p)} />;
    if (tab === "settings")
      return (
        <section className="panel block-pad">
          <h2>Profile settings</h2>
          <small>Local review reference · {p.id}</small>
          <p>Audience · {p.business.visibility}</p>
          <a href="/supplier?tab=profile&step=7">Change discoverability →</a>
          <details>
            <summary>Archive supplier</summary>
            <p>Archiving removes any publication immediately. Reopen as a draft from this page.</p>
            <Form ctx={ctx} action="archive" button="Confirm archive" next="/supplier" />
          </details>
        </section>
      );
    const due = await reviewDue(c, p);
    const { counts, rows } = await metrics(c, p.id);
    return (
      <>
        {tab === "overview" && (
          <>
            <section className="panel block-pad">
              <div className="tools">
                <h2>{p.name}</h2>
                <span className="badge FEASIBLE">{p.lifecycle.replaceAll("_", " ")}</span>
              </div>
              <p>{p.business.description}</p>
              <small>
                Profile {complete(p.business)}% complete · Revision {p.version} · Completeness measures
                information supplied only.
              </small>
            </section>
            <div className="panel stats">
              {Object.entries({
                "Active capabilities": counts.active,
                "Draft capabilities": counts.draft,
                "Due for review": due.length,
                "Evidence expiring in 14 days": counts.expiring,
              }).map(([name, count]) => (
                <div key={name}>
                  <small>{name}</small>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
            <p>
              {counts.declarations
                ? counts.declarations + " availability entries"
                : "Availability unknown · No schedule declared."}
            </p>
            {due.map((i) => (
              <a href="/supplier?tab=capabilities" key={i.id}>
                {i.name} · {i.reason} →
              </a>
            ))}
            {!counts.active && (
              <div className="notice">
                Describe your first capability and review its limits before sharing.
              </div>
            )}
          </>
        )}
        <section className="panel block-pad">
          <h2>Recent changes</h2>
          {rows.slice(0, tab === "activity" ? 30 : 5).map((r) => (
            <div className="entry" key={r.id}>
              {r.kind}
              <small>{r.created.toISOString()}</small>
            </div>
          ))}
        </section>
      </>
    );
  }
  return (
    <div className="supply">
      <div className="tools supply-tabs">
        {tabs.map(([id, name]) => (
          <a href={"/supplier?tab=" + id} aria-current={tab === id ? "page" : undefined} key={id}>
            {name}
          </a>
        ))}
      </div>
      {await panel()}
    </div>
  );
}
