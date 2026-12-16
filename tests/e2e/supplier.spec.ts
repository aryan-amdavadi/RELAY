import { test, expect } from "@playwright/test";
test("supplier onboarding through withdrawal and private evidence access", async ({ page }) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(10000);
  const name = "Fictional " + crypto.randomUUID().slice(0, 12),
    secret = "Confidential synthetic fixture";
  const field = (key: string) => page.locator('main [name="' + key + '"]:visible').first();
  const fill = async (data: Record<string, string>) => {
    for (const [k, v] of Object.entries(data)) await field(k).fill(v);
  };
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const save = async (button: string) => {
    const response = page.waitForResponse(
      (r) => r.request().method() === "POST" && /api\/(workspace|evidence)$/.test(r.url()),
    );
    const navigation = page.waitForEvent("framenavigated", (f) => f === page.mainFrame());
    await click(button);
    expect((await response).ok()).toBeTruthy();
    await navigation;
    await page.waitForLoadState("load");
  };
  const tab = async (name: string) => {
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.locator(".supply-tabs [aria-current]")).toHaveText(name);
  };
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  };
  await page.goto("/supplier");
  await expect(page).toHaveURL(/sign-in/);
  await page.goto("/sign-up");
  await page.getByLabel("Display name").fill("Synthetic supplier");
  await page.getByLabel("Email").fill(crypto.randomUUID() + "@example.test");
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await click("Create account");
  await expect(page.locator("#draft")).toBeEditable();
  await page.goto("/team");
  await page.getByLabel("Organization name").fill(name);
  await click("Create organization");
  await expect(page.getByLabel("Active workspace").locator("option:checked")).toHaveText(name);
  await page.goto("/supplier");
  const steps: Record<string, string>[] = [
    { name, admin: secret, description: "Synthetic box studio", type: "Manufacturer" },
    { base: "Factory", areas: "Surat" },
    { category: "Packaging", products: "Boxes" },
    { operations: "Assembly" },
    { orders: "100 boxes" },
    { limits: "No foil" },
    { proof: secret },
    {},
  ];
  for (const [i, data] of steps.entries()) {
    await expect(page.getByText("Step " + (i + 1) + " of 9")).toBeVisible();
    if (i === 2) {
      await page.goto("/supplier");
      await expect(field("category")).toBeVisible();
    }
    await fill(data);
    if (i === 7) await field("visibility").selectOption("MARKETPLACE_VISIBLE");
    await save("Save and continue");
  }
  await fits();
  await save("Activate private supplier");
  await expect(page.getByText("ACTIVE PRIVATE")).toBeVisible();
  await tab("Capabilities");
  await page.getByText("Add capability manually").click();
  await fill({
    name: "Rigid boxes",
    materials: "Rigid board",
    products: name.replaceAll("-", "").replaceAll(" ", ""),
    min: "100",
    max: "600",
    thickness: "2",
    variant: "Board",
    maxLength: "300",
    exclusions: "Individual names",
  });
  for (const [k, v] of Object.entries({
    status: "ACTIVE",
    support: "SUPPORTED",
    unit: "boxes",
    visibility: "MARKETPLACE_VISIBLE",
    taxonomy: "rigid-box-manufacturing",
  }))
    await field(k).selectOption(v);
  await fits();
  await save("Save capability");
  await fill({ source: "We manufacture folding cartons. Minimum order is 100 boxes." });
  await click("Compile description");
  await expect(field("min")).toHaveValue("100");
  await fill({ name: "Reviewed cartons", min: "150" });
  await page.getByLabel("I reviewed this specification").check();
  await save("Approve and save capability");
  await expect(page.getByText(/Reviewed cartons · v1/)).toBeVisible();
  await page
    .getByText(/Supplier copilot/)
    .first()
    .click();
  await page
    .getByText(/Inspect private Capability DNA/)
    .first()
    .click();
  await expect(page.getByText(/Self-declared only/).first()).toBeVisible();
  await fits();
  await tab("Production resources");
  await fill({ name: "Workshop", location: "Surat" });
  await save("Add facility");
  await page.getByLabel("Resource name").fill("Synthetic cutter");
  await field("capability").selectOption({ label: "Rigid boxes" });
  await save("Register resource");
  await tab("Capacity");
  await field("capability").selectOption({ label: "Rigid boxes" });
  await field("unit").selectOption("boxes");
  await fill({ quantity: "500" });
  await save("Record capacity");
  await expect(page.getByText(/500 boxes per working day remaining/)).toBeVisible();
  await tab("Availability calendar");
  await field("capability").selectOption({ label: "Rigid boxes" });
  await save("Save schedule");
  await expect(page.locator('[data-state="Available by declaration"]').first()).toBeVisible();
  await fits();
  await tab("Evidence vault");
  await field("capability").selectOption({ label: "Rigid boxes" });
  await fill({
    scope: "Manufacturing sample",
    source: "Test",
    description: secret,
    observed: "2020-01-01",
    expires: "2099-01-01",
  });
  const buffer = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  await field("file").setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer });
  await save("Upload evidence");
  const url = await page.getByText("Download private attachment").getAttribute("href");
  const result = await page.request.get(url!);
  expect(result.headers()["content-disposition"]).toContain("attachment");
  expect(await result.body()).toEqual(buffer);
  await fits();
  await tab("Capability Graph");
  await page.getByText("Browse matching nodes as a list").click();
  await page.getByRole("button", { name: "CAPABILITY · Rigid boxes" }).click();
  await expect(page.getByText(/Outgoing · SUPPORTED_BY/)).toBeVisible();
  await click("Zoom in");
  await fits();
  await tab("Capability Passport");
  await save("Save preview as private revision");
  await page.getByLabel("I approve this saved revision").check();
  await save("Publish approved revision");
  await expect(page.getByText(/Published revision/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Published revision/)).toBeVisible();
  await fits();
  await page.goto("/dashboard");
  await page.getByLabel("Active workspace").selectOption({ label: "Personal" });
  await expect(page.getByText(/Personal workspace · OWNER/)).toBeVisible();
  expect((await page.request.get(url!)).status()).toBe(403);
  await page.goto("/suppliers?name=" + encodeURIComponent(name));
  const semantic = async () => {
    await page.getByText("Search by concept").click();
    await page
      .getByLabel("Product, material or process")
      .fill(name.replaceAll("-", "").replaceAll(" ", ""));
    await click("Find capabilities");
  };
  await semantic();
  await expect(page.locator("article").filter({ hasText: name }).first()).toBeVisible();
  await page.getByText(/Inspect passport/).click();
  await expect(page.getByText(/Rigid boxes · SUPPORTED/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText(secret);
  await expect(page.locator("main")).not.toContainText("Reviewed cartons");
  await fits();
  await page.getByLabel("Active workspace").selectOption({ label: name });
  await expect(page.getByText(/Organization · OWNER/)).toBeVisible();
  await page.goto("/supplier?tab=passport");
  await save("Unpublish now");
  await expect(page.getByText(/Private · To publish/)).toBeVisible();
  await page.goto("/suppliers?name=" + encodeURIComponent(name));
  await expect(page.getByText(/No published suppliers match/)).toBeVisible();
  await semantic();
  await expect(page.getByText("No related publications found.")).toBeVisible();
});
