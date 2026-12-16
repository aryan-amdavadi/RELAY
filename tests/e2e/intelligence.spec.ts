import { test, expect, type Page } from "@playwright/test";
async function signup(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Display name").fill("Synthetic analyst");
  await page.getByLabel("Email").fill(crypto.randomUUID() + "@example.test");
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#draft")).toBeEditable();
}
async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
test("workspace consent, preview, local fallback and revision isolation", async ({ page, browser }) => {
  test.setTimeout(90000);
  await signup(page);
  const text = "150 boxes in Ahmedabad under ₹45000 within 12 days";
  await page.locator("#draft").fill(text);
  await page.getByRole("button", { name: "Analyze requirement" }).click();
  await expect(page.getByText("Review your requirement")).toBeVisible();
  const url = page.url();
  await page.goto("/intelligence");
  await expect(page.getByText(/External AI disabled/)).toBeVisible();
  await expect(page.getByText(/No external requests/)).toBeVisible();
  await page.getByLabel("compile intent").check();
  await page.getByText("Save processing policy").click();
  await expect(page.getByText(/Permitted tasks · COMPILE_INTENT/)).toBeVisible();
  await page.getByText("Allow reviewed external processing").click();
  await expect(page.getByText("Revoke my consent")).toBeVisible();
  await fits(page);
  await page.goto(url);
  await page.getByText(/Procurement copilot/).click();
  await expect(page.getByText("Record answer").first()).toBeVisible();
  await page.getByText("Inspect Intent DNA").click();
  await expect(page.locator(".intel mark").first()).toBeVisible();
  await page.getByLabel("Processing mode").selectOption("HYBRID");
  await expect(page.getByText(/External processing preview/)).toBeVisible();
  await page.getByText("Approve preview and request analysis").click();
  await expect(page.getByText(/DETERMINISTIC · Provider unavailable/)).toBeVisible();
  await page.getByLabel("Scenario field").selectOption("quantity");
  await page.getByLabel("Hypothetical value").fill("220 boxes");
  await page.getByText("Preview change").click();
  await expect(page.getByText(/Market impact unknown/)).toBeVisible();
  await expect(page.locator("#draft")).toHaveValue(text);
  await fits(page);
  await page.getByText("Adopt as unconfirmed revision").click();
  await expect(page.getByText("Revision history · 2")).toBeVisible();
  await page.reload();
  await expect(page.locator("#draft")).toHaveValue(text);
  const other = await browser.newPage();
  try {
    await signup(other);
    await other.goto(url);
    await expect(other.locator("body")).not.toContainText(text);
    await expect(other.locator("#draft")).toHaveCount(0);
  } finally {
    await other.close();
  }
  await page.goto("/intelligence");
  await page.getByText("Revoke my consent").click();
  await expect(page.getByText("Allow reviewed external processing")).toBeVisible();
  await test.step("isolated fixture lab demonstrates disagreement, failure and exhaustion", async () => {
    await page.goto("/intelligence-lab");
    await expect(page.getByText("CONFLICT · budget")).toBeVisible();
    await expect(page.locator("mark")).toContainText("45 hazaar");
    await expect(page.getByText(/outsourced ·/)).toBeVisible();
    await fits(page);
    for (const [example, result] of [
      ["AI-assisted", "AGREEMENT · budget"],
      ["Timeout", "TIMEOUT · Local fallback"],
      ["Invalid output", "INVALID_OUTPUT · Local fallback"],
      ["Budget exhausted", "Budget exhausted · Local fallback"],
      ["Injection", "Injection rejected · Local fallback"],
    ]) {
      await page.getByRole("combobox", { name: "Example", exact: true }).selectOption(example);
      await page.getByText("Run example").click();
      await expect(page.getByText(result)).toBeVisible();
    }
  });
});
