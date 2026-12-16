import { expect, test } from "@playwright/test";
import { example } from "../../src/demo/gift-boxes";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Fictional demo · No messages sent").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
});

test("recommends only confirmed matches as limits change", async ({ page }) => {
  const a = page.getByRole("article", { name: "Supplier A" });
  const b = page.getByRole("article", { name: "Supplier B" });
  const c = page.getByRole("article", { name: "Supplier C" });
  const winner = page.getByText("Recommended", { exact: true });
  await expect(page.getByRole("textbox", { name: "What do you need?" })).toHaveValue(example.description);
  await expect(a).toContainText("Recommended");
  await expect(a).toContainText("₹6,500 below budget");
  await expect(a).toContainText("3 days to spare");
  await expect(b).toContainText("2 days past deadline");
  await expect(c).toContainText("Needs confirmation");
  await page.getByLabel("Delivery within").fill("14");
  await expect(b).toContainText("Recommended");
  await expect(b).toContainText("₹32,000");
  await expect(winner).toHaveCount(1);
  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.getByLabel("Delivery within")).toHaveValue("12");
  await page.getByLabel("Total budget").fill("35000");
  await expect(page.getByText(/No feasible offers/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(winner).toHaveCount(0);
  await page.getByLabel("Total budget").fill("38,500");
  await expect(winner).toHaveCount(0);
  await page.getByLabel("Budget comparison").selectOption("up to");
  await expect(a).toContainText("Recommended");
});

test("validates changes and isolates the manual brief", async ({ page }) => {
  const cards = page.getByRole("article");
  await page.getByLabel("Delivery within").fill("0");
  await expect(page.getByText("Enter at least 1")).toBeVisible();
  await expect(cards).toHaveCount(0);
  await page.getByLabel("Delivery within").fill("12");
  await page.getByLabel("Quantity").fill("500");
  await expect(page.getByText(/need reconfirmation/)).toBeVisible();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "New brief" }).click();
  await expect(page.getByRole("textbox", { name: "What do you need?" })).toBeFocused();
  await expect(page.getByLabel("Quantity")).toHaveValue("");
  await expect(page.getByText(/Sample approved/)).toHaveCount(0);
  for (const [name, value] of Object.entries(example)) {
    const control = page.locator("#" + name);
    if (name === "operator" || name === "printing") await control.selectOption(value);
    else await control.fill(value);
  }
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "Load example" }).click();
  await expect(cards).toHaveCount(3);
});

test("sorts independently of eligibility and opens details by keyboard", async ({ page }) => {
  await page.getByLabel("Sort offers").selectOption("Lowest price");
  const first = page.getByRole("article").first();
  await expect(first).toContainText("Supplier B");
  await expect(first).not.toContainText("Recommended");
  const button = first.getByRole("button", { name: "View details" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Within 12 days");
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
});

test("copies the distinct-print question without sending", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Draft follow-up" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("150 boxes");
  await expect(dialog).toContainText("₹42,750");
  await expect(dialog).toContainText("by day 10");
  await dialog.getByRole("button", { name: "Copy draft" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("distinct print");
});
