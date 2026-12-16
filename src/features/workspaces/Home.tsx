import { privatePage, Events } from "./Shell";
import { overview } from "@/server/services/requirements";
import { recent, feed } from "@/server/services/summary";
import { Draft } from "./Draft";
export function home(newOnly = false) {
  return privatePage(newOnly ? "New requirement" : "Overview", async (c, scope) => {
    const counts = await overview(c);
    const list = await recent(c);
    const {
      rows: [preferences],
    } = await c.db.query('select "privateDefault" from preferences where uid=$1', [c.uid]);
    const stats = {
      "Total requirements": Object.values(counts).reduce((s, n) => s + n, 0),
      "Active drafts": counts.DRAFT,
      Confirmed: counts.CONFIRMED,
      "Needs clarification": counts.NEEDS_CLARIFICATION,
    };
    return (
      <>
        {!newOnly && (
          <div className="stats panel">
            {Object.entries(stats).map(([k, n]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{n ?? 0}</strong>
              </div>
            ))}
          </div>
        )}
        {c.role !== "VIEWER" ? (
          <Draft
            scope={scope}
            personal={c.personal}
            privateDefault={c.personal || preferences.privateDefault}
          />
        ) : (
          <p>You have read-only access.</p>
        )}
        {!newOnly && (
          <div className="split">
            <section className="panel block-pad">
              <h3>Recent requirements</h3>
              {list.length ? (
                list.map((r) => (
                  <a className="entry" href={"/requirements/" + r.id} key={r.id}>
                    {r.title}
                    <small>{r.status.replaceAll("_", " ")}</small>
                  </a>
                ))
              ) : (
                <p className="muted">Start typing above to save your first draft.</p>
              )}
            </section>
            <section className="panel block-pad">
              <h3>Recent activity</h3>
              <Events rows={await feed(c)} />
            </section>
          </div>
        )}
      </>
    );
  });
}
