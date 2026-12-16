import { privatePage } from "@/features/workspaces/Shell";
import { cases, lab } from "@/server/intelligence/lab";
import { synthetic, studio } from "@/demo/intelligence-fixtures";
import "@/features/intelligence/review.css";
export default async function Page({ searchParams }: { searchParams: Promise<{ example?: string }> }) {
  const { example } = await searchParams;
  const selected = cases.find((x) => x === example) ?? cases[1];
  return privatePage("Intelligence lab", async () => {
    const r = await lab(selected);
    return (
      <>
        <section className="panel block-pad intel">
          <b>Synthetic fixtures only · No live AI, storage or spending</b>
          <form className="tools">
            <label>
              Example
              <select name="example" defaultValue={selected}>
                {cases.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <button className="solid">Run example</button>
          </form>
          <p>
            {selected} · {r.status} {r.review.length ? "" : "· Local fallback"}
          </p>
          <p className="source">{synthetic}</p>
          {r.review.map(({ outcome, proposal, protection }) => (
            <article key={proposal.field}>
              <h3>
                {outcome} · {proposal.field}
              </h3>
              <p>
                Suggested {proposal.value} · Original {protection.facts[0]?.value}
              </p>
              <mark>
                {proposal.evidence?.quote} [{proposal.evidence?.start}–{proposal.evidence?.end}]
              </mark>
            </article>
          ))}
          <h3>Intent DNA · deterministic</h3>
          <small>{r.dna.fingerprint}</small>
          {r.dna.constraints.map((c, n) => (
            <p key={n}>
              {c.field} · {c.value} · {c.priority}
            </p>
          ))}
          {r.questions.map((q) => (
            <p key={q.field}>
              {q.level} · {q.prompt}
            </p>
          ))}
          <h3>
            Scenario · {r.scenario.before} → {r.scenario.after}
          </h3>
          <p>{r.scenario.impact}</p>
        </section>
        <section className="panel block-pad intel">
          <h2>Capability DNA · fictional studio</h2>
          <small>{r.digest}</small>
          <p>{studio}</p>
          {r.supplier.facts.map((f, n) => (
            <p key={n}>
              {f.field} · {f.text}
            </p>
          ))}
          <h3>Concept lookup · VDP</h3>
          {r.retrieval.rows.map((x) => (
            <p key={x.name}>
              {x.name} · {x.process} · {x.limit}
            </p>
          ))}
          <small>Related descriptions only. No feasibility or verification established.</small>
        </section>
      </>
    );
  });
}
