import Link from "next/link";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { LayoutGrid, Plus, Files, NotebookPen, Activity, Users, Settings } from "lucide-react";
import { identity } from "@/server/auth";
import { workspace, Denied, type Context } from "@/server/services/access";
import { options, feed } from "@/server/services/summary";
import { Toolbar } from "./Controls";
import type { Scope } from "./client";

const navigation = [
  ["Overview", "/dashboard", LayoutGrid],
  ["New requirement", "/requirements/new", Plus],
  ["My requirements", "/requirements", Files],
  ["Autonomous discovery", "/discovery", Activity],
  ["Discover suppliers", "/suppliers", Users],
  ["Inquiries", "/inquiries", Files],
  ["Drafts", "/drafts", NotebookPen],
  ["Activity", "/activity", Activity],
  ["Team", "/team", Users],
  ["Settings", "/settings", Settings],
] as const;
export function Events({ rows }: { rows: Awaited<ReturnType<typeof feed>> }) {
  return rows.length ? (
    rows.map((e) => (
      <div className="entry" key={e.id}>
        <b>{e.kind}</b>
        <small>
          {e.name ?? "Former member"} · {e.created.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{" "}
          IST
        </small>
      </div>
    ))
  ) : (
    <p>No activity yet.</p>
  );
}
export async function privatePage(
  title: string,
  render: (c: Context, s: Scope) => Promise<React.ReactNode>,
) {
  const me = await identity(await headers());
  if (!me) redirect("/sign-in");
  try {
    return await workspace(me, null, async (c) => {
      const scope = { actor: c.uid, org: c.org };
      const list = await options(c);
      const nav = (
        <nav>
          <a className="brand" href="/dashboard">
            <svg aria-hidden="true" viewBox="0 0 36 36">
              <path fill="#ed531c" d="M1 4h10l10 14-10 14H1l10-14zm14 0h10l10 14-10 14H15l10-14z" />
            </svg>{" "}
            RELAY
          </a>
          {title === "Supplier workspace" ? (
            <a href="/dashboard">← Buyer workspace</a>
          ) : (
            <a href="/supplier">Supplier workspace →</a>
          )}
          {!c.personal && ["ADMIN", "OWNER"].includes(c.role) && (
            <a href="/inquiries?side=supplier">Incoming inquiries</a>
          )}
          {navigation
            .filter(([, href]) => href !== "/requirements/new" || c.role !== "VIEWER")
            .map(([label, href, Icon]) => (
              <a key={href} aria-current={title === label ? "page" : undefined} href={href}>
                <Icon />
                {label}
              </a>
            ))}
          <Link href="/">Guest demo ↗</Link>
        </nav>
      );
      return (
        <div className="office" key={c.org}>
          <aside>{nav}</aside>
          <div className="desk">
            <Toolbar scope={scope} name={c.name} workspaces={list.map(({ id, name }) => ({ id, name }))}>
              {nav}
            </Toolbar>
            <main>
              <p className="eyebrow">
                {c.personal ? "Personal workspace" : "Organization"} · {c.role}
              </p>
              <h1>{title === "Overview" ? "Welcome, " + c.name : title}</h1>
              {await render(c, scope)}
            </main>
          </div>
        </div>
      );
    });
  } catch (e) {
    if (e instanceof Denied && e.status === 401) redirect("/sign-in");
    notFound();
  }
}
