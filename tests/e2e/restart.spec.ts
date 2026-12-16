import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";

test("PostgreSQL draft and session survive a production server restart", async ({ page }, info) => {
  test.setTimeout(60000);
  const port = info.project.name === "mobile" ? "3194" : "3193";
  const url = "http://127.0.0.1:" + port;
  for (let pass = 0; pass < 2; pass++) {
    const server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", port],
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
      } else {
        await page.goto(url + "/supplier");
        await expect(page.getByText("Step 2 of 9")).toBeVisible();
        await page.getByText("Previous step").click();
        await expect(page.locator('main [name="name"]')).toHaveValue("Fictional restart fixture");
        await page.getByLabel("Active workspace").selectOption({ label: "Personal" });
        await expect(page.getByText(/Personal workspace · OWNER/)).toBeVisible();
        await page.goto(url + "/drafts");
        await page.getByRole("link", { name: /Recovered after restart/ }).click();
        await expect(page.locator("#draft")).toHaveValue("Recovered after restart");
      }
    } finally {
      if (server.exitCode === null) {
        const exited = once(server, "exit");
        server.kill("SIGTERM");
        await exited;
      }
    }
  }
});
