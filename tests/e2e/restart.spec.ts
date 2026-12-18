import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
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
  for (const p of [page, seller]) {
    p.setDefaultTimeout(20000);
    p.setDefaultNavigationTimeout(20000);
  }
  const pilot = new Pilot(page, seller, db, url, names, ids);
  let path = "",
    planner = "",
    simUrl = "",
    finderUrl = "";
  const keyboard = async (name: string) => {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toBeEnabled();
    await button.press("Enter");
  };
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
          "--import",
          "./tests/fixtures/restart-drain.mjs",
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
          await page.goto(url + path);
          await page.getByRole("link", { name: "Plan with multiple suppliers" }).press("Enter");
          await expect(page.getByText("2 · Review task graph")).toBeVisible();
          planner = page.url();
          await page.getByLabel("Inspect", { exact: true }).press("Space");
          await keyboard("Update proposed steps");
          await expect(page.getByText(/Inspect · 150/)).toBeVisible();
          for (const name of names) await page.getByLabel(name, { exact: true }).press("Space");
          await page.getByLabel(/I reviewed these steps/).press("Space");
          await keyboard("Search plans");
          for (const n of [1, 2]) {
            const choice = page.getByLabel(new RegExp("Plan " + n + " ·"));
            await expect(choice).toBeEnabled();
            await choice.press("Space");
            await expect(choice).toBeChecked();
          }
          await expect(page.getByText("Cost breakdown")).toHaveCount(2);
          await expect(page.getByText("Schedule and critical path")).toHaveCount(2);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true,
          );
          await page.getByRole("button", { name: "Save reviewed plan" }).first().press("Enter");
          await expect(page.getByText("Saved revision 1")).toBeVisible();
          await keyboard("Open saved plan");
          await page.getByRole("link", { name: "Simulate fulfillment" }).press("Enter");
          await expect(page.getByText("Evaluation complete")).toBeVisible({ timeout: 15000 });
          simUrl = page.url();
          await page.getByLabel(/Release delay/).fill("24");
          await page.getByLabel(/Add to evaluated set/).press("Space");
          await keyboard("Run simulation");
          const evaluated = page.getByText(/2 \/ 2 evaluated/);
          await expect(evaluated).toBeVisible({ timeout: 15000 });
          await page.getByText("Event table and quantity flow").first().press("Enter");
          await expect(page.getByRole("table").first()).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true,
          );
          await page.getByLabel(/Add to evaluated set/).uncheck();
          await page.getByLabel(/Keep other task changes/).check();
          await page.getByLabel("Task to change").selectOption({ index: 1 });
          await page.getByLabel(/Release delay/).fill("48");
          const completed = page.waitForResponse(
            (r) => r.url().endsWith("/api/simulation") && r.request().method() === "POST",
          );
          await keyboard("Run simulation");
          expect((await completed).ok()).toBe(true);
          await keyboard("Save evaluated scenarios");
          await expect(page.getByText("Saved simulation 1")).toBeVisible();
          const download = page.waitForEvent("download");
          await keyboard("Download JSON");
          const file = await download;
          expect(file.suggestedFilename()).toBe("fulfillment-review.json");
          const content = await readFile(await file.path(), "utf8");
          const record = JSON.parse(content);
          expect(record.version.engine).toBe("events-1");
          expect(record.head).toBe(1);
          expect(record.cases[1].changes[0].delay).toBe(24);
          expect(record.cases[1].changes[1].delay).toBe(48);
          expect(record.summary.evaluated).toBe(2);
          for (const forbidden of [...ids, ...names, "@example.test", '"org"', '"uid"'])
            expect(content.includes(forbidden)).toBe(false);
          await page.evaluate(() => {
            window.print = () => {
              document.body.dataset.printed = "yes";
            };
          });
          await keyboard("Print decision record");
          await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
          await page.emulateMedia({ media: "print" });
          await expect(page.locator(".simulation form").first()).toBeHidden();
          await expect(evaluated).toBeVisible();
          await expect(page.getByRole("heading", { name: "Evaluated assumptions" })).toBeVisible();
          await page.emulateMedia({ media: "screen" });
          await page.getByRole("link", { name: "Find alternatives" }).press("Enter");
          await expect(page.getByRole("heading", { name: "Alternative Finder" })).toBeVisible();
          const review = page.getByLabel("Review source");
          await review.selectOption("1");
          await expect(page.getByText(/Required stress/).first()).toBeVisible();
          finderUrl = page.url();
          expect((await seller.goto(finderUrl))?.status()).toBe(404);
          const status = page.locator(".finder [role=status]");
          let resume!: () => void;
          const delayed = new Promise<void>((r) => {
            resume = r;
          });
          await page.route(
            "**/api/alternatives",
            async (route) => {
              await delayed;
              await route.abort().catch(() => {});
            },
            { times: 1 },
          );
          const started = page.waitForRequest((r) => r.url().endsWith("/api/alternatives"));
          await keyboard("Find alternatives");
          await started;
          try {
            await keyboard("Cancel search");
          } finally {
            resume();
          }
          await expect(status).toHaveText("Search cancelled", { timeout: 15000 });
          for (const box of await page.locator(".finder [name=category]").all())
            if ((await box.inputValue()) !== "specification") await box.uncheck();
          await keyboard("Find alternatives");
          await expect(page.getByText(/No distinct option/)).toBeVisible({ timeout: 15000 });
          await page.getByLabel("Extra days for review").fill("1");
          await page.locator(".finder [name=category][value=supplier]").check();
          await keyboard("Find alternatives");
          await expect(page.getByText(/No feasible alternative in/)).toBeVisible({ timeout: 15000 });
          await page.getByText("Checks and evidence").first().press("Enter");
          await expect(page.locator(".finder article details").first()).toContainText("unknown");
          await expect(page.getByRole("button", { name: /Create advisory draft/ })).toHaveCount(0);
          await page.getByLabel("Shortlist option 1", { exact: true }).press("Space");
          await page.getByLabel("Ranking preference").selectOption("Delivery");
          await expect(page.getByLabel("Ranking preference")).toHaveValue("Delivery", {
            timeout: 15000,
          });
          await expect(page.getByRole("heading", { name: "Option 1", exact: true })).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true,
          );
          await keyboard("Save private search");
          await expect(status).toHaveText("Saved search 2");
          const altDownload = page.waitForEvent("download");
          await keyboard("Download alternative JSON");
          const altText = await readFile(await (await altDownload).path(), "utf8");
          const alt = JSON.parse(altText);
          expect(alt.report.engine).toBe("finder-1");
          expect(alt.selected).toHaveLength(1);
          expect(alt.source.simulation).toBe(1);
          for (const id of [...ids, "@example.test", '"org"', '"actor"'])
            expect(altText.includes(id)).toBe(false);
          await page.evaluate(() => {
            window.print = () => {
              document.body.dataset.printed = "yes";
            };
          });
          await keyboard("Print comparison");
          await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
          await page.emulateMedia({ media: "print" });
          await expect(page.locator(".finder form")).toBeHidden();
          await expect(page.getByText("Compare shortlisted options")).toBeVisible();
          await page.emulateMedia({ media: "screen" });
          await page.goto(url + "/simulation-lab");
          const missed = page.getByText(
            /Missed pickup · deliver ready at 193 h, departs at 288 h, arrives at 336 h/,
          );
          await expect(missed).toBeVisible();
          await page.getByLabel("Extra inspection hours").fill("0");
          await keyboard("Replay synthetic set");
          await expect(missed).toHaveCount(0);
          await expect(page.getByText(/Exact · 0 late/)).toBeVisible();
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
          await page.goto(planner);
          await keyboard("Open saved plan");
          await expect(page.getByText("Saved plan · revision 1")).toBeVisible();
          await page.goto(simUrl);
          await keyboard("Replay revision 1");
          await expect(page.getByText("Replayed revision 1")).toBeVisible();
          await expect(page.getByText(/2 \/ 2 evaluated/)).toBeVisible();
          await page.goto(finderUrl);
          await keyboard("Restore save 2");
          await expect(page.getByText("Restored search 2")).toBeVisible({ timeout: 15000 });
          await expect(page.getByLabel("Shortlist option 1", { exact: true })).toBeChecked();
          await keyboard("Prepare unsent questions for option 1");
          await page.getByText("Review unsent clarification 1").click();
          await expect(page.getByText(/DRAFT · Not delivered/)).toBeVisible();
          await pilot.resume();
        } else {
          await pilot.compareQuotes();
          await page.goto(planner);
          await keyboard("Refresh saved evidence");
          await expect(page.getByText(/Evidence changed/)).toBeVisible();
          await page.getByLabel(names[0], { exact: true }).press("Space");
          await page.getByLabel(/I reviewed these steps/).press("Space");
          await keyboard("Search plans");
          await page.getByLabel(/Plan 1 ·/).press("Space");
          await keyboard("Save reviewed plan");
          await expect(page.getByText("Saved revision 2")).toBeVisible();
          await keyboard("Open saved plan");
          const simTab = await page.context().newPage();
          const link = await page
            .getByRole("link", { name: "Simulate fulfillment" })
            .getAttribute("href");
          await simTab.goto(new URL(link!, url).href);
          await expect(simTab.getByText("Evaluation complete")).toBeVisible({ timeout: 15000 });
          await keyboard("Draft task inquiries");
          await page.getByText("Review task draft 1").click();
          await expect(page.getByText("Task disclosure")).toBeVisible();
          await expect(page.getByText(/DRAFT · Not delivered/)).toBeVisible();
          await expect(
            page.locator("details").filter({ hasText: "Exact recipient preview" }).locator("pre"),
          ).not.toContainText("45000");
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
          await simTab.getByRole("button", { name: "Refresh source" }).click();
          await expect(simTab.getByText(/Plan or evidence changed/)).toBeVisible();
          await expect(simTab.getByText(/Unchanged baseline/)).toHaveCount(0);
          await simTab.close();
          await page.getByText("Refresh results").click();
          await expect(page.getByText(/Previous run is stale/)).toBeVisible();
          await expect(page.getByText(names[0], { exact: false })).toHaveCount(0);
          await page.getByText("Rerun matching").click();
          await expect(article(1)).toBeVisible();
          await expect(article(0)).toHaveCount(0);
          await expect(page.getByText(/Previous run is stale/)).toHaveCount(0);
          await page.goto(planner);
          await keyboard("Refresh saved evidence");
          await expect(page.getByText(/Evidence changed/)).toBeVisible();
          await expect(page.getByLabel(names[0], { exact: true })).toHaveCount(0);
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
            const exited = once(server, "exit", { signal: AbortSignal.timeout(20000) });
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
