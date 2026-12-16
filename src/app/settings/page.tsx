import { privatePage } from "@/features/workspaces/Shell";
import { Command, SessionButton } from "@/features/workspaces/Controls";
import { preferences } from "@/server/services/settings";
import { options } from "@/server/services/summary";
import { manager } from "@/domain/workspaces/policy";
export default function Page() {
  return privatePage("Settings", async (c, scope) => {
    const prefs = await preferences(c),
      list = await options(c);
    const owned = list.filter((o) => !o.personal);
    const owner =
      owned.length &&
      (
        await c.db.query(
          "select 1 from membership m join organization o on o.id=m.org where uid=$1 and role='OWNER' and personal is null",
          [c.uid],
        )
      ).rowCount;
    return (
      <>
        <section className="panel block-pad">
          <h2>Profile & preferences</h2>
          <a href="/intelligence">Intelligence, privacy & usage →</a>
          <p>{c.email}</p>
          <Command scope={scope} action={{ type: "settings" }} submit="Save preferences">
            <label>
              Display name
              <input required name="name" defaultValue={c.name} maxLength={80} />
            </label>
            <label>
              Language
              <select name="language" defaultValue={prefs.language}>
                <option>English</option>
                <option>Hindi</option>
                <option>Gujarati</option>
              </select>
            </label>
            <label>
              Currency
              <select name="currency" defaultValue={prefs.currency}>
                <option>INR</option>
                <option>USD</option>
                <option>EUR</option>
              </select>
            </label>
            <label>
              Timezone
              <select name="zone" defaultValue={prefs.zone}>
                <option>Asia/Kolkata</option>
                <option>UTC</option>
                <option>Asia/Dubai</option>
              </select>
            </label>
            <label>
              Default workspace
              <select name="home" defaultValue={prefs.home}>
                {list.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Team drafts
              <select name="privacy" defaultValue={prefs.privateDefault ? "private" : "shared"}>
                <option value="private">Private</option>
                <option value="shared">Shared</option>
              </select>
            </label>
          </Command>
          <p className="muted">
            Preferences are recorded for future localization. The interface remains English, deadlines use
            Kolkata time and money stays in INR. Default workspace applies at sign-in.
          </p>
        </section>
        {!c.personal && manager(c.role) && (
          <Command scope={scope} action={{ type: "rename" }} submit="Rename organization">
            <input aria-label="New organization name" required name="name" maxLength={80} />
          </Command>
        )}
        <section className="panel block-pad">
          <h2>Sessions & privacy</h2>
          <div className="tools">
            <SessionButton />
            <SessionButton others />
          </div>
          <a className="underline" href={"/api/export?org=" + c.org}>
            Download my data for this workspace
          </a>
        </section>
        <section className="panel block-pad">
          <h3>Delete account</h3>
          {owner ? (
            <p>Transfer ownership of each organization before deleting your account.</p>
          ) : (
            <>
              <p>
                Your personal workspace, private briefs, memberships and sessions will be removed. Shared
                briefs remain with their organizations. Type DELETE and enter your password.
              </p>
              <Command
                scope={scope}
                action={{ type: "erase" }}
                submit="Delete my account"
                confirm="Permanently delete your account?"
                go="/sign-in"
              >
                <input
                  aria-label="Type DELETE"
                  name="confirmation"
                  required
                  pattern="DELETE"
                  placeholder="DELETE"
                />
                <input
                  type="password"
                  name="password"
                  aria-label="Current password"
                  autoComplete="current-password"
                  required
                  placeholder="Password"
                />
              </Command>
            </>
          )}
        </section>
      </>
    );
  });
}
