import { test, expect } from "@playwright/test";
import { Pool } from "pg";
import { connection } from "../../src/server/db/config";
import { insert, projection } from "../fixtures/publications";
import { Pilot } from "./scout-journey";
import { spawn } from "node:child_process";
import { once } from "node:events";

test("PostgreSQL draft and session survive a production server restart", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(240000);
  const port = info.project.name === "mobile" ? "3194" : "3193";
  const url = "http://127.0.0.1:" + port;
  const pool = new Pool(connection("test"));
  const db = await pool.connect();
  const ids = [crypto.randomUUID(), crypto.randomUUID()];
  const names = ids.map((id) => "Synthetic " + id.slice(0, 8));
  const seller = await browser.newPage({ viewport: page.viewportSize() });
  const pilot = new Pilot(page, seller, db, url, names, ids);
  let path = "";
  const article = (index: number) => page.locator(".matches article").filter({ hasText: names[index] });
  const find = page.getByRole("button", { name: "Find suppliers" });
  try {
    expect((await db.query("select current_database() n")).rows[0].n).toBe("relay_test");

    for (const [i, id] of ids.entries()) {
      await db.query("insert into organization(id,name) values($1,$2)", [id, names[i]]);
      const p = projection(names[i], "boxes", "Box printing", "200");
      p.claims[0].observed = new Date().toISOString();
      await insert(db, id, p);
    }
    for (let pass = 0; pass < 3; pass++) {
      const server = spawn(
        process.execPath,
        [
          "node_modules/next/dist/bin/next",
          "start",
          "--hostname",
          "127.0.0.1",
          "--port",
          port,
          "--keepAliveTimeout",
          "1000",
        ],
        {
          env: { ...process.env, RELAY_ORIGIN: url, RELAY_TARGET: "test" },
          stdio: "ignore",
        },
      );
      try {
        await expect
          .poll(
            async () =>
              fetch(url)
                .then((r) => r.ok)
                .catch(() => false),
            { timeout: 15000 },
          )
          .toBe(true);
        expect(server.exitCode).toBeNull();
        if (!pass) {
          await page.goto(url + "/sign-up");
          await page.getByLabel("Display name").fill("Restart fixture");
          await page.getByLabel("Email").fill(crypto.randomUUID() + "@example.test");
          await page.getByLabel("Password").fill(crypto.randomUUID());
          await page.getByRole("button", { name: "Create account" }).click();
          await page.locator("#draft").fill("Recovered after restart");
          await expect(page.getByText(/Saved ·/)).toBeVisible();
          await page.goto(url + "/requirements/new");
          await page.locator("#draft").fill("150 boxes in Ahmedabad under ₹45000 within 12 days");
          await page.getByRole("button", { name: "Analyze requirement" }).click();
          const print = page.locator("form").filter({ hasText: "Is printing required?" });
          await expect(print.locator("select")).toBeVisible();
          await expect(page.getByLabel("Active workspace")).toBeEnabled();
          await print.locator("select").selectOption("Optional");
          await expect(print.getByRole("button", { name: "Apply" })).toBeEnabled();
          await print.getByRole("button", { name: "Apply" }).click();
          await expect(page.getByText("Revision history · 2")).toBeVisible();
          await page.getByRole("button", { name: "Review complete brief" }).click();
          await page.getByRole("button", { name: "Confirm requirement" }).click();
          await expect(find).toBeVisible();
          path = new URL(page.url()).pathname;
          await page.route("**/api/matching", (r) => r.fulfill({ status: 503 }), { times: 1 });
          await find.click();
          await expect(page.getByText(/Matching unavailable/)).toBeVisible();
          await find.press("Enter");
          await article(0).getByText("Why this result?").press("Enter");
          await expect(article(0).getByText("Questions to resolve")).toBeVisible();
          for (const i of [0, 1]) await article(i).getByRole("checkbox").press("Space");
          await page.getByRole("button", { name: "Compare selected (2)" }).press("Enter");
          await expect(page.getByText(/Side by side · revision/)).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true,
          );
          await article(0).getByText("Add to shortlist").click();
          await expect(article(0).getByText("Remove from shortlist")).toBeVisible();
          await page.reload();
          await find.click();
          await expect(article(0).getByText("Remove from shortlist")).toBeVisible();
          await pilot.send(path);
          await page.goto(url + "/team");
          await page.getByLabel("Organization name").fill("Fictional restart lab");
          await page.getByRole("button", { name: "Create organization" }).click();
          await expect(page.getByLabel("Active workspace").locator("option:checked")).toHaveText(
            "Fictional restart lab",
          );
          await page.goto(url + "/supplier");
          for (const key of ["name", "description", "admin", "type"])
            await page.locator('main [name="' + key + '"]').fill("Fictional restart fixture");
          await page.getByRole("button", { name: "Save and continue" }).click();
          await expect(page.getByText("Step 2 of 9")).toBeVisible();
        } else if (pass === 1) {
          await page.goto(url + "/supplier");
          await expect(page.getByText("Step 2 of 9")).toBeVisible();
          await page.getByText("Previous step").click();
          await expect(page.locator('main [name="name"]')).toHaveValue("Fictional restart fixture");
          await page.getByLabel("Active workspace").selectOption({ label: "Personal" });
          await expect(page.getByText(/Personal workspace · OWNER/)).toBeVisible();
          await page.goto(url + "/drafts");
          await page.getByRole("link", { name: /Recovered after restart/ }).click();
          await expect(page.locator("#draft")).toHaveValue("Recovered after restart");
          await pilot.resume();
        } else {
          await pilot.compareQuotes();
          await page.goto(url + path);
          await find.click();
          const saved = page.getByLabel("Shortlisted only");
          await saved.click();
          await expect(saved).toBeChecked();
          await expect(article(0).getByText("Remove from shortlist")).toBeVisible();
          await expect(article(1)).toHaveCount(0);
          await db.query(
            `update supplier set lifecycle='ACTIVE_PRIVATE',private=true,"optIn"=false,published=null where org=$1`,
            [ids[0]],
          );
          await page.getByText("Refresh results").click();
          await expect(page.getByText(/Previous run is stale/)).toBeVisible();
          await expect(page.getByText(names[0], { exact: false })).toHaveCount(0);
          await page.getByText("Rerun matching").click();
          await expect(article(1)).toBeVisible();
          await expect(article(0)).toHaveCount(0);
          await expect(page.getByText(/Previous run is stale/)).toHaveCount(0);
        }
      } finally {
        try {
          // Leave both documents before graceful shutdown. Preserve both browser
          // contexts, including cookies, for the next process.
          await Promise.all(
            [page, seller].map((p) => (p.isClosed() ? undefined : p.goto("about:blank"))),
          );
        } finally {
          if (server.exitCode === null && server.signalCode === null) {
            const exited = once(server, "exit");
            server.kill("SIGTERM");
            await exited;
          }
        }
      }
    }
  } finally {
    await seller.close();
    try {
      await db.query("delete from organization where id=any($1::text[]) and name=any($2::text[])", [
        ids,
        names,
      ]);
    } finally {
      db.release(true);
      await pool.end();
    }
  }
});
