import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
async function signup(p: Page) {
  const email = crypto.randomUUID() + "@example.test";
  await p.goto("/sign-up");
  await p.getByLabel("Display name").fill("Synthetic buyer");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(crypto.randomUUID());
  await p.getByRole("button", { name: "Create account" }).click();
  await expect(p.locator("#draft")).toBeVisible();
  return email;
}
test("private negotiation from submitted offer through draft, response and advisory handoff", async ({
  page: p,
  browser,
}) => {
  test.setTimeout(120000);
  const email = await signup(p);
  const child = spawn(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", "tests/fixtures/negotiation.ts", email],
    {
      env: { ...process.env, RELAY_TARGET: "test", RELAY_AI_ENABLED: "false" },
      stdio: ["pipe", "pipe", "ignore"],
    },
  );
  const done = once(child, "exit");
  const outsider = await browser.newPage();
  try {
    const offer = await Promise.race([
      once(child.stdout, "data").then(([v]) => JSON.parse(String(v))),
      done.then(() => {
        throw Error("Fixture unavailable");
      }),
    ]);
    await p.goto("/inquiries?offers=" + offer.brief);
    await p.getByText("Explore negotiation").press("Enter");
    const desk = p.locator(".negotiation"),
      status = desk.getByRole("status"),
      button = (name: string) => desk.getByRole("button", { name, exact: true }).press("Enter"),
      label = (s: string) =>
        ["Quotation", "Ranking focus", "Reported position"].includes(s)
          ? desk.getByRole("combobox", { name: s, exact: true })
          : desk.getByLabel(s, { exact: true });
    await expect(status).toHaveText("Ready for review");
    await expect(label("Quotation")).toHaveValue(offer.inquiry);
    await expect(desk.getByText("Fallbacks · BATNA")).toBeVisible();
    await signup(outsider);
    expect((await outsider.goto(p.url()))?.status()).toBe(404);
    let release!: () => void;
    const delay = new Promise<void>((r) => {
      release = r;
    });
    await p.route(
      "**/api/negotiation",
      async (r) => {
        await delay;
        await r.abort().catch(() => {});
      },
      { times: 1 },
    );
    const started = p.waitForRequest((r) => r.url().endsWith("/api/negotiation"));
    await button("Compare proposals");
    await started;
    try {
      await button("Cancel review");
    } finally {
      release();
    }
    await expect(status).toHaveText("Review cancelled");
    await label("Allow Unit price").check();
    await label("Unit price").fill("25000");
    await label("Maximum total").fill("42");
    await button("Compare proposals");
    await expect(status).toHaveText("Comparison ready");
    await expect(desk.getByText("No feasible proposal in this search.")).toBeVisible();
    await expect(desk.getByText(/Total ceiling/).first()).toBeVisible();
    await label("Maximum total").fill("4444123");
    await label("Allow Delivery shift in days").check();
    await label("Delivery shift in days").fill("-1");
    await label("Terms per package").fill("1");
    await button("Compare proposals");
    await expect(label("Compare option 1")).toBeVisible();
    await label("Ranking focus").selectOption("tradeoff");
    await expect(label("Ranking focus")).toHaveValue("tradeoff");
    await expect(desk.getByText(/Mutually exclusive options/)).toBeVisible();
    await label("Compare option 1").check();
    await label("Compare option 2").check();
    await expect(desk.getByText(/concessions ·/).first()).toBeVisible();
    await expect(desk.getByText(/One-day disruption/).first()).toBeVisible();
    await expect(desk.getByText(/warranty and balance timing unconfirmed/)).toBeVisible();
    await button("Preview unsent draft");
    const text = desk.locator("pre").first();
    await expect(text).toContainText("UNSENT");
    await expect(text).not.toContainText("4444123");
    await expect(text).not.toContainText("44,441.23");
    await expect(text).toContainText("Option 2");
    await button("Save unsent draft");
    await expect(status).toHaveText("Recorded draft · revision 2");
    await label("Compare option 2").uncheck();
    await button("Save private revision");
    await expect(status).toHaveText("Recorded save · revision 3");
    await p.reload();
    await button("Restore save 3");
    await expect(label("Compare option 1")).toBeChecked();
    await button("Create advisory handoff");
    await expect(desk.getByText("Advisory commercial review only")).toBeVisible();
    await label("Reported position").selectOption("conditional");
    await button("Record response privately");
    await expect(desk.getByText("Round 1 · conditional")).toBeVisible();
    const file = p.waitForEvent("download");
    await button("Download private JSON");
    const doc = JSON.parse(await readFile(await (await file).path(), "utf8"));
    expect(doc.history).toHaveLength(5);
    expect(doc.config.maximum).toBe(4444123);
    expect(doc.report.engine).toBe("negotiation-1");
    await p.evaluate(() => {
      window.print = () => {
        document.body.dataset.printed = "yes";
      };
    });
    await button("Print private summary");
    await expect(p.locator("body")).toHaveAttribute("data-printed", "yes");
    await p.emulateMedia({ media: "print" });
    await expect(desk.locator("form").first()).toBeHidden();
    await p.emulateMedia({ media: "screen" });
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    child.stdin.end();
    await outsider.close();
    expect((await done)[0]).toBe(0);
  }
});
