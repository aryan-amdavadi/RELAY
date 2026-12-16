import { test, expect, type Page } from "@playwright/test";

async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
async function signup(page: Page) {
  const email = crypto.randomUUID() + "@example.test",
    password = crypto.randomUUID();
  await page.goto("/sign-up");
  await page.getByLabel("Display name").fill("Test buyer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Welcome, Test buyer")).toBeVisible();
  return { email, password };
}
test("private buyer lifecycle and workspace switching", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/sign-in/);
  const credentials = await signup(page);
  await fits(page);
  const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
  await page.locator("#draft").fill(text);
  await page.getByRole("button", { name: "Analyze requirement" }).click();
  await expect(page.getByText("Review your requirement")).toBeVisible();
  const print = page.locator("form").filter({ hasText: "Is printing required?" });
  await print.locator("select").selectOption("Optional");
  await print.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Revision history · 2")).toBeVisible();
  await page.getByRole("button", { name: "Review complete brief" }).click();
  await page.getByRole("button", { name: "Confirm requirement" }).click();
  await expect(page.getByText("Buyer confirmed", { exact: true })).toBeVisible();
  const find = page.getByRole("button", { name: "Find suppliers" });
  await expect(find).toBeEnabled();
  await find.focus();
  await expect(find).toBeFocused();
  await find.press("Enter");
  await expect(page.getByRole("heading", { name: "Supplier results" })).toBeFocused();
  await page.getByLabel("Outcome filter").selectOption("COMPATIBLE");
  await expect(page.getByText("No results for these filters.")).toBeVisible();
  await fits(page);
  await page.reload();
  await expect(page.locator("#draft")).toHaveValue(text);
  await expect(page.getByText("Buyer confirmed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit confirmed brief" }).click();
  await page.getByRole("button", { name: "Change Quantity & units" }).click();
  await page.getByLabel("Edit quantity & units").fill("200 boxes");
  await page.getByRole("button", { name: "Save change" }).click();
  await page.getByText("Revision history · 5").click();
  await page.getByRole("button", { name: "Compare revisions" }).click();
  await expect(page.getByText("Changed fields · Quantity & units")).toBeVisible();
  await fits(page);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Restore revision 4" }).click();
  await expect(page.getByText("Revision history · 6")).toBeVisible();
  await page.goto("/team");
  await page.getByLabel("Organization name").fill("Fixture Studio");
  await page.getByRole("button", { name: "Create organization" }).click();
  await expect(page.getByText(/Start typing above/)).toBeVisible();
  await expect(page.getByLabel("Active workspace").locator("option:checked")).toHaveText(
    "Fixture Studio",
  );
  await page.getByLabel("Active workspace").selectOption({ label: "Personal" });
  await expect(page.getByText(/Personal workspace · OWNER/)).toBeVisible();
  await page.locator("#draft").fill("Synthetic recoverable order");
  await expect(page.getByText(/Saved ·/)).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/sign-in/);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: /Synthetic recoverable/ }).click();
  await expect(page.locator("#draft")).toHaveValue("Synthetic recoverable order");
});
test("guest example imports only with approval and carries no quotations", async ({ page }) => {
  await signup(page);
  await page.goto("/");
  const text = await page.locator("#description").inputValue();
  await page.getByRole("button", { name: "Import draft" }).click();
  await page.getByRole("button", { name: "Save privately in Personal" }).click();
  await expect(page.locator("#draft")).toHaveValue(text);
  await expect(page.getByText("DRAFT · Private")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await fits(page);
});
test("two tabs can compare stale text and keep a private copy", async ({ page, context }) => {
  await signup(page);
  await page.locator("#draft").fill("First version");
  await expect(page.getByText(/Saved ·/)).toBeVisible();
  await page.goto("/drafts");
  await page.getByRole("link", { name: /First version/ }).click();
  await expect(page.locator("#draft")).toHaveValue("First version");
  const second = await context.newPage();
  await second.goto(page.url());
  await page.locator("#draft").fill("Saved from first tab");
  await expect(page.getByText(/Unsaved changes/)).toBeVisible();
  await expect(page.getByText(/Saved ·/)).toBeVisible();
  await second.locator("#draft").fill("Alternative from second tab");
  await expect(second.getByText("Compare with latest saved version")).toBeVisible();
  await expect(second.getByText("Saved from first tab")).toBeVisible();
  await second.getByRole("button", { name: "Save private copy" }).click();
  await expect(second.getByText("Compare with latest saved version")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#draft")).toHaveValue("Saved from first tab");
  await page.goto("/drafts");
  await expect(page.getByRole("link", { name: /Alternative from second tab/ })).toBeVisible();
});
