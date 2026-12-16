import { Matches } from "@/features/matching/Matches";
import { Buyer } from "@/features/intelligence/Buyer";
import { intentDNA } from "@/server/intelligence/dna";
import { privatePage } from "@/features/workspaces/Shell";
import { SavedReview } from "@/features/workspaces/SavedReview";
import { Command } from "@/features/workspaces/Controls";
import { Draft } from "@/features/workspaces/Draft";
import { detail, history } from "@/server/services/requirements";
import { mayEdit, writer } from "@/domain/workspaces/policy";
import { labels, keys } from "@/domain/procurement/categories";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> };
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params,
    q = await searchParams;
  return privatePage("Requirement", async (c, scope) => {
    const { record: r, text, intent } = await detail(c, id);
    const editable = mayEdit(c.role, r.creator === c.uid, r.private);
    const target = { id, version: r.version };
    const archived = r.status === "ARCHIVED";
    const from = Number(q.from) || Math.max(1, r.revision - 1),
      to = Number(q.to) || r.revision;
    const past =
      r.revision &&
      Number.isSafeInteger(from) &&
      Number.isSafeInteger(to) &&
      from > 0 &&
      to > 0 &&
      from <= r.revision &&
      to <= r.revision
        ? await history(c, id, from, to)
        : null;
    return (
      <>
        <div className="tools">
          <b>
            {r.status.replaceAll("_", " ")} · {r.private ? "Private" : "Shared"}
          </b>
          {writer(c.role) && (
            <Command
              scope={scope}
              action={{ type: "duplicate", id, request: crypto.randomUUID() }}
              submit="Duplicate as draft"
              go="detail"
            />
          )}
          {editable && (
            <Command
              scope={scope}
              action={{ ...target, type: archived ? "unarchive" : "archive" }}
              submit={archived ? "Restore archive" : "Archive"}
            />
          )}
          {editable && !r.revision && !archived && r.creator === c.uid && (
            <Command
              scope={scope}
              action={{ ...target, type: "delete" }}
              submit="Delete draft"
              confirm="Permanently delete this draft?"
              go="/drafts"
            >
              <input
                aria-label="Confirm password to delete"
                type="password"
                name="password"
                placeholder="Password to delete"
                required
                autoComplete="current-password"
              />
            </Command>
          )}
        </div>
        {!archived && intent && r.status === "CONFIRMED" && intent.confirmed ? (
          <Matches
            key={r.version}
            scope={scope}
            target={{ ...target, revision: intent.revision }}
            editable={editable}
            terms={intent.constraints
              .filter((k) => !["preferred", "optional"].includes(k.priority))
              .map((k) => labels[k.field] + " · " + k.value)}
          />
        ) : (
          !archived && <small>Confirm this requirement before finding suppliers.</small>
        )}
        {editable && !archived ? (
          <Draft
            scope={scope}
            initial={{ record: { ...target, updatedAt: r.updatedAt.toISOString() }, text }}
          />
        ) : (
          <p className="source">{text}</p>
        )}
        {past && (
          <details className="panel block-pad" open={!!q.from}>
            <summary>Revision history · {r.revision}</summary>
            {past.rows.map((v) => (
              <p className="entry" key={v.number}>
                Revision {v.number} · {v.origin} · {v.name ?? "Former member"} · {v.created.toISOString()}
              </p>
            ))}
            <form className="tools">
              <label>
                From revision
                <input type="number" name="from" min={1} max={r.revision} defaultValue={from} />
              </label>
              <label>
                To revision
                <input type="number" name="to" min={1} max={r.revision} defaultValue={to} />
              </label>
              <button className="solid">Compare revisions</button>
            </form>
            <div className="split">
              {[past.earlier, past.later].map((v, i) => (
                <section key={i}>
                  <h3>
                    Revision {v.revision} · {v.confirmed ? "Confirmed" : "Unconfirmed"}
                  </h3>
                  <p className="source">{v.original}</p>
                  {keys
                    .filter((k) => v.fields[k].value)
                    .map((k) => (
                      <p key={k}>
                        <b>{labels[k]}</b> · {v.fields[k].value}
                      </p>
                    ))}
                </section>
              ))}
            </div>
            <p>Changed fields · {past.changes.map((k) => labels[k]).join(", ") || "None"}</p>
            {editable && !archived && (
              <Command
                scope={scope}
                action={{ ...target, type: "restore", from }}
                submit={"Restore revision " + from}
                confirm="Append this revision as an unconfirmed brief? This replaces the current working draft."
                go={"/requirements/" + id}
              />
            )}
          </details>
        )}
        {editable && !archived && intent && r.status !== "DRAFT" && (
          <>
            <Buyer
              key={r.version}
              scope={scope}
              intent={intent}
              version={r.version}
              digest={intentDNA(intent).fingerprint}
            />
            <SavedReview scope={scope} intent={intent} version={r.version} />
          </>
        )}
      </>
    );
  });
}
