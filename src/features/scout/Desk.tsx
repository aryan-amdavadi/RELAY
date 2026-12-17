"use client";
import { useReady } from "../suppliers/useReady";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Scope } from "../workspaces/client";
import type { inbox } from "../../server/scout/inbox";
import type { evaluateReply } from "../../server/scout/evaluate";
import { terminal } from "../../domain/scout/lifecycle";
import { Review, Result } from "./Review";
import { Studio } from "./Studio";
import { call, url, type View, type Act } from "./client";
import "./scout.css";
import { Preferences, type Config } from "./Preferences";
import type { compare, activity } from "../../server/scout/desk";
type Props = {
  activity: Awaited<ReturnType<typeof activity>> | null;
  config: Config;
  noticePage: number;
  notices: Awaited<ReturnType<typeof import("../../server/scout/notices").notices>>;
  scope: Scope;
  supplier: boolean;
  side: "supplier" | "buyer";
  page: number;
  exact?: boolean;
  search?: string;
  status?: string;
  list: Awaited<ReturnType<typeof inbox>>;
  data: View | null;
};
export function Desk({
  activity: group,
  notices,
  config,
  noticePage,
  scope,
  supplier,
  side,
  page,
  list,
  data: d,
  exact = false,
  search = "",
  status = "",
}: Props) {
  const buyer = side === "buyer",
    root = "/inquiries?side=" + side;
  const [selected, pick] = useState<string[]>([]),
    [results, set] = useState<Awaited<ReturnType<typeof compare>>>([]),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  const [evaluation, show] = useState<Awaited<ReturnType<typeof evaluateReply>>>(),
    [history, more] = useState(d?.history),
    [index, jump] = useState(0);
  const lock = useRef(false),
    ready = useReady();
  const act: Act = async (action, extra = {}) => {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      const params = { id: d?.id, version: d?.version, ...extra };
      if (action === "exportRecord") {
        const json = await call(scope, action, { id: d?.id, side });
        const a = document.createElement("a");
        const href = URL.createObjectURL(
          new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }),
        );
        a.href = href;
        a.download = "inquiry-" + d?.id + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      } else if (action === "compare") set(await call(scope, action, selected));
      else if (action === "evaluateReply") show(await call(scope, action, params));
      else if (action === "timeline") {
        more(await call(scope, action, { id: d?.id, side, ...extra }));
        jump(Number((extra as { page: number }).page));
      } else {
        await call(scope, action, action === "mark" || action === "settings" ? extra : params);
        location.reload();
        return;
      }
    } catch (e) {
      say((e as Error).message);
      set([]);
      show(undefined);
    }
    wait(false);
    lock.current = false;
  };
  const end = d && terminal(d.state);
  const link = (n: number) =>
    root +
    "&" +
    new URLSearchParams({ page: String(n), search, status, ...(exact ? { exact: "1" } : {}) });
  return (
    <div className="scout">
      <div className="tools">
        <a href="/inquiries">Buyer campaigns</a>
        {supplier && <a href="/inquiries?side=supplier">Supplier inbox</a>}
        <Link href="/requirements">Requirements</Link>
      </div>
      <details open={noticePage > 0}>
        <summary>Notifications · {notices.unread} unread</summary>
        {notices.rows.map((n) => (
          <div className="tools" key={n.event}>
            <a href={url(n.id, n.supplier)}>
              {n.kind.replaceAll("_", " ")} · {n.id.slice(0, 8)}
            </a>
            {!n.seen && (
              <button
                className="outline"
                disabled={busy || !ready}
                onClick={() => act("mark", { event: n.event })}
              >
                Mark read
              </button>
            )}
          </div>
        ))}
        {noticePage > 0 && <a href={root + "&notice=" + (noticePage - 1)}>Newer notices</a>}
        {notices.more && <a href={root + "&notice=" + (noticePage + 1)}>Earlier notices</a>}
      </details>
      <p role="status">{busy ? "Updating…" : ""}</p>
      {error && <p role="alert">{error}</p>}
      <fieldset className="scout-body" disabled={busy || !ready}>
        {!d && <Preferences config={config} act={act} supplier={supplier} />}
        {d && !buyer && (
          <button
            className="outline"
            onClick={() => {
              if (confirm("Block future inquiries from this buyer workspace?")) void act("block");
            }}
          >
            Block buyer workspace
          </button>
        )}
        {d && buyer && d.active && (
          <small>
            Suggested follow-up interval · {config?.settings.interval ?? 3} days. No automatic messages.
          </small>
        )}
        {d ? (
          <>
            <a href={root}>← Back to inbox</a>
            <button className="outline" onClick={() => act("exportRecord")}>
              Export inquiry record
            </button>
            <section className="panel block-pad">
              <small>
                {d.visible.purpose.replaceAll("_", " ")} · REVISION {d.visible.revision}
              </small>
              <h2>{buyer ? d.visible.recipient : "Request for " + d.visible.fields.product}</h2>
              <p>
                {d.state.replaceAll("_", " ")} · {d.delivered ? "Delivered" : "Not delivered"} ·{" "}
                {d.read ? "Read" : "Unread"}
              </p>
              <p>{d.visible.notice} Internal marketplace · No cost · No attachments</p>
              <p>Response deadline · {d.visible.due ?? "Not specified"}</p>
              <h3>Shared requirements</h3>
              <pre>{JSON.stringify(d.visible.fields, null, 2)}</pre>
              {d.visible.coalition && (
                <>
                  <h3>Task disclosure</h3>
                  <pre>{JSON.stringify(d.visible.coalition, null, 2)}</pre>
                  {buyer && d.review && (
                    <a href={"/coalitions?brief=" + d.review.plan.target.id}>
                      Recheck in coalition planner
                    </a>
                  )}
                </>
              )}
              {d.visible.questions.map((q) => (
                <p key={q.id}>
                  <b>{q.category}</b> · {q.prompt}
                </p>
              ))}
              <small>Requested breakdown · {d.visible.commercial.join(", ") || "None"}</small>
              <Review d={d} act={act} />
              <div className="tools">
                {!end && buyer && (
                  <button
                    className="outline"
                    onClick={() => act("change", { operation: d.delivered ? "close" : "cancel" })}
                  >
                    {d.delivered ? "Close inquiry" : "Cancel inquiry"}
                  </button>
                )}
                {!end && !buyer && (
                  <>
                    {d.state === "DISPATCHED" && (
                      <button className="solid" onClick={() => act("change", { operation: "review" })}>
                        Accept for review
                      </button>
                    )}
                    <button className="outline" onClick={() => act("change", { operation: "decline" })}>
                      Decline inquiry
                    </button>
                  </>
                )}
              </div>
            </section>
            {d.delivered && (
              <section className="panel block-pad">
                <Result d={d} />
                {!d.visible.coalition && buyer && d.current?.payload.quote && d.review && (
                  <a href={"/inquiries?offers=" + d.review.plan.target.id + "&only=" + d.id}>
                    Review delivered cost
                  </a>
                )}
                {!buyer && !end && (
                  <>
                    <Studio d={d} act={act} />
                    {d.active && (
                      <button className="outline" onClick={() => act("withdraw")}>
                        Withdraw response
                      </button>
                    )}
                  </>
                )}
                {!d.visible.coalition &&
                  buyer &&
                  d.current &&
                  !end &&
                  !["APPROVED", "DRAFT"].includes(d.state) && (
                    <div className="tools">
                      <button
                        className="solid"
                        onClick={() => act("evaluateReply", { reviewed: true, response: d.response })}
                      >
                        Reevaluate reviewed answers
                      </button>
                      <button className="outline" onClick={() => act("follow")}>
                        Draft follow-up
                      </button>
                    </div>
                  )}
                {evaluation && (
                  <div role="status">
                    <h3>Changed checks</h3>
                    <p>
                      {evaluation.before} → {evaluation.after}
                    </p>
                    {evaluation.changes.map((k) => (
                      <p key={k.id}>
                        {k.id} · {k.verdict}
                      </p>
                    ))}
                    <p>Open · {evaluation.remaining.join(", ") || "None"}</p>
                    {evaluation.issues.map((i, n) => (
                      <p key={n}>
                        {i.id} · {i.why}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            )}
            <section className="panel block-pad">
              <h2>Conversation</h2>
              {!end && d.delivered && (!buyer || d.state === "AWAITING_BUYER_CLARIFICATION") && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act("clarify", {
                      body: new FormData(e.currentTarget).get("body"),
                      side,
                      explicit: true,
                    });
                  }}
                >
                  <label>
                    Plain text for this recipient only. Keep private information out.
                    <textarea name="body" required maxLength={1200} />
                  </label>
                  <button className="outline">
                    {buyer ? "Send clarification reply" : "Request buyer clarification"}
                  </button>
                </form>
              )}
              {history?.events.map((e, n) => (
                <p key={n}>
                  <small>
                    {String(e.created)} · revision {e.revision}
                  </small>
                  {e.text ? e.side + " · " + e.text : "System · " + e.kind.replaceAll("_", " ")}
                </p>
              ))}
              {index > 0 && (
                <button onClick={() => act("timeline", { page: index - 1 })}>Newer activity</button>
              )}
              {history?.more && (
                <button onClick={() => act("timeline", { page: index + 1 })}>Older activity</button>
              )}
            </section>
          </>
        ) : (
          <>
            <section className="panel block-pad">
              <h2>{buyer ? "Scout campaigns" : "Incoming inquiries"}</h2>
              {group && (
                <section className="entry">
                  <h3>
                    Campaign activity · {group.name} · requirement revision {group.number}
                  </h3>
                  {group.events.map((e, index) => (
                    <a key={index} href={url(e.id)}>
                      {e.name} · {e.kind.replaceAll("_", " ")} · revision {e.revision} ·{" "}
                      {e.created.toISOString()}
                    </a>
                  ))}
                  {group.page > 0 && (
                    <a href={root + "&group=" + group.anchor + "&activity=" + (group.page - 1)}>
                      Newer campaign events
                    </a>
                  )}
                  {group.more && (
                    <a href={root + "&group=" + group.anchor + "&activity=" + (group.page + 1)}>
                      Older campaign events
                    </a>
                  )}
                  <a href={root}>Hide activity</a>
                </section>
              )}
              <form className="tools">
                <input type="hidden" name="side" value={side} />
                <label>
                  Search inquiries
                  <input name="search" defaultValue={search} maxLength={80} />
                </label>
                <label>
                  <input type="checkbox" name="exact" value="1" defaultChecked={exact} />
                  Exact inquiry ID only
                </label>
                <label>
                  Status
                  <select name="status" defaultValue={status}>
                    <option value="">All</option>
                    {[
                      "DRAFT",
                      "APPROVED",
                      "DISPATCHED",
                      "UNDER_REVIEW",
                      "AWAITING_BUYER_CLARIFICATION",
                      "RESPONSE_RECEIVED",
                      "PARTIALLY_ANSWERED",
                      "RESPONSE_DRAFT",
                      "DECLINED",
                      "CLOSED",
                      "CANCELLED",
                      "EXPIRED",
                    ].map((k) => (
                      <option key={k} value={k}>
                        {k.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="outline">Filter</button>
              </form>
              {!list.rows.length && (
                <p>
                  {buyer
                    ? "Find suppliers on a confirmed requirement and open Plan with Scout."
                    : "No incoming inquiries here. Check participation and filters."}
                </p>
              )}
              {list.rows.map((r) => (
                <article key={r.id}>
                  <a href={url(r.id, !buyer)}>
                    <strong>{r.name}</strong> · {r.state.replaceAll("_", " ")}
                  </a>
                  <small>
                    {r.campaign} · {r.unread ? "Unread · " : ""}
                    {r.hasDraft ? "Response draft · " : ""}
                    {r.answered ? "Response received · " : ""}
                    {r.deadline ? String(r.deadline).slice(0, 10) : "No deadline"} · {r.id.slice(0, 8)}
                  </small>
                  {buyer && <a href={root + "&group=" + r.id}>Campaign activity · {r.campaign}</a>}
                  {buyer && r.answered && (
                    <label>
                      <input
                        type="checkbox"
                        checked={selected.includes(r.id)}
                        disabled={selected.length >= 3 && !selected.includes(r.id)}
                        onChange={(e) =>
                          pick(
                            e.target.checked ? [...selected, r.id] : selected.filter((v) => v !== r.id),
                          )
                        }
                      />{" "}
                      Compare {r.name}
                    </label>
                  )}
                </article>
              ))}
              <div className="tools">
                {page > 0 && <a href={link(page - 1)}>Previous page</a>}
                {list.more && <a href={link(page + 1)}>Next page</a>}
                {buyer && (
                  <button
                    className="solid"
                    disabled={selected.length < 2}
                    onClick={() => act("compare")}
                  >
                    Compare responses
                  </button>
                )}
              </div>
            </section>
            {!!results.length && (
              <>
                <h2>Response comparison</h2>
                <p>Same requirement revision · preliminary declarations only.</p>
                <div className="sg">
                  {results.map((r) => (
                    <div key={r.id}>
                      <Result d={r} />
                      <details>
                        <summary>Checks when this inquiry was sent</summary>
                        {r.baseline.map((k) => (
                          <p key={k.id}>
                            {k.id} · {k.status} · {k.reason.replaceAll("_", " ")}
                          </p>
                        ))}
                      </details>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
