import { test, expect, type Page } from "@playwright/test";
import { examples } from "../../src/demo/intent-examples";

async function enter(page: Page, text: string) {
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  const box = page.getByRole("textbox", { name: "What do you need?" });
  await box.fill(text);
  await box.press("Control+Enter");
  await expect(page.getByRole("heading", { name: "Review your requirement" })).toBeVisible();
  await fits(page);
}
async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("resolves a contradiction, answers a question and confirms a reviewed revision", async ({
  page,
}) => {
  await enter(
    page,
    "150 boxes in Ahmedabad within 12 days, budget under ₹30,000, minimum budget ₹40,000.",
  );
  const next = page.getByRole("button", { name: "Review complete brief" });
  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: "Resolve Budget" }).click();
  await page.getByLabel("Edit budget").fill("Under ₹48000");
  await page.getByRole("button", { name: "Save change" }).click();
  await expect(next).toBeEnabled();
  const print = page.locator("form").filter({ hasText: "Is printing required?" });
  await print.locator("select").selectOption("Required");
  await print.getByRole("button", { name: "Apply" }).click();
  await expect(next).toBeDisabled();
  const art = page.locator("form").filter({ hasText: "Is print-ready artwork available?" });
  await art.locator("select").selectOption("Yes");
  await art.getByRole("button", { name: "Apply" }).click();
  await next.click();
  await expect(page.locator(".summary .review-row").filter({ hasText: "Under ₹48,000" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm requirement" }).click();
  await expect(page.getByText("Buyer confirmed", { exact: true })).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Edit confirmed brief" }).click();
  await page.getByRole("button", { name: "Change Quantity & units" }).click();
  await page.getByLabel("Edit quantity & units").fill("190 boxes");
  await page.getByRole("button", { name: "Save change" }).click();
  await page.getByRole("button", { name: /History · 7/ }).click();
  await expect(page.getByText(/150 boxes → 190 boxes/)).toBeVisible();
  await page.getByRole("button", { name: "Restore as new revision" }).click();
  await expect(page.getByRole("button", { name: /History · 8/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Quantity & units 150 boxes/ })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});
test("uses mixed language and highlights evidence, then returns to the original demo", async ({
  page,
}) => {
  await page.getByLabel("Fictional examples").selectOption("1");
  await page.getByRole("button", { name: "Analyze requirement" }).click();
  await expect(page.getByText(/English · Hinglish/)).toBeVisible();
  await page.getByRole("button", { name: /Delivery location Surat/ }).click();
  await expect(page.locator("mark")).toHaveText("Surat");
  await expect(page.getByRole("article")).toHaveCount(0);
  await fits(page);
  await page.getByRole("button", { name: "Back to composer" }).click();
  await page.getByRole("button", { name: "Load example" }).click();
  await expect(page.getByRole("article", { name: "Supplier A" })).toContainText("Recommended");
});
test("manual fallback and privacy warning keep input local", async ({ page }) => {
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: "Analyze requirement" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Describe");
  await page.getByRole("button", { name: "Manual entry" }).click();
  await page.locator("#description").fill("Boxes for sample@example.test");
  await page.locator("#quantity").fill("120");
  await page.locator("#destination").fill("Pune");
  await page.locator("#days").fill("10");
  await page.locator("#printing").selectOption("optional");
  await page.locator("#budget").fill("25000");
  await page.getByRole("button", { name: "Review manual brief" }).click();
  await expect(page.getByText(/Possible Email/)).toBeVisible();
  await page.getByRole("button", { name: "Dismiss warning" }).click();
  await expect(page.getByRole("button", { name: /Quantity & units 120 boxes/ })).toBeVisible();
  await fits(page);
});
test("handles long source text, defers questions and keeps the round bounded", async ({ page }) => {
  await enter(page, examples[0][1] + " " + "x".repeat(500));
  await expect(page.locator("form")).toHaveCount(3);
  await page.getByRole("button", { name: "Not sure" }).first().click();
  await expect(page.getByText("What dimensions should each box have?")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review complete brief" })).toBeDisabled();
  await fits(page);
});
