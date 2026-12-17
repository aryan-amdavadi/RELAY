import { expect, type Page } from "@playwright/test";
import type { PoolClient } from "pg";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function change(p: Page, label: string) {
  const response = p.waitForResponse(
    (r) => r.url().endsWith("/api/scout") && r.request().method() === "POST",
  );
  const load = p.waitForEvent("load", { timeout: 25000 });
  await button(p, label).click();
  expect((await response).status()).toBe(200);
  await load;
  await expect(p.locator(".scout")).toBeVisible();
}
async function fits(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
export class Pilot {
  links: string[] = [];
  constructor(
    private buyer: Page,
    private seller: Page,
    private db: PoolClient,
    private url: string,
    private names: string[],
    private ids: string[],
  ) {}
  async select(i: number) {
    const p = this.seller;
    await p.goto(this.url + "/dashboard");
    const workspace = p.getByLabel("Active workspace");
    if ((await workspace.inputValue()) !== this.ids[i]) {
      await Promise.all([p.waitForEvent("load"), workspace.selectOption({ label: this.names[i] })]);
    }
    await expect(p.getByLabel("Active workspace").locator("option:checked")).toHaveText(this.names[i]);
    await p.goto(this.url + "/inquiries?side=supplier");
  }
  async approve() {
    const p = this.buyer;
    await expect(p.getByText("Exact recipient preview")).toBeVisible();
    await expect(
      p.locator("details").filter({ hasText: "Exact recipient preview" }).locator("pre"),
    ).not.toContainText("45000");
    await change(p, "Approve exact inquiry");
    await change(p, "Send internal inquiry");
    await expect(p.getByText(/DISPATCHED · Delivered/)).toBeVisible();
  }
  async send(path: string) {
    const p = this.seller,
      b = this.buyer;
    const email = crypto.randomUUID() + "@example.test";
    await p.goto(this.url + "/sign-up");
    await p.getByLabel("Display name").fill("Fictional supplier");
    await p.getByLabel("Email").fill(email);
    await p.getByLabel("Password").fill(crypto.randomUUID());
    await button(p, "Create account").click();
    await expect(p.locator("#draft")).toBeVisible();
    for (const [i, id] of this.ids.entries()) {
      await this.db.query(
        `insert into membership(org,uid,role) select $1,id,'OWNER' from "user" where email=$2`,
        [id, email],
      );
      await this.select(i);
      await p.getByText("Communication preferences", { exact: true }).click();
      await p.getByLabel("Accept internal inquiries").check();
      await change(p, "Save communication preferences");
      if (i) {
        await b.goto(this.url + path);
        await button(b, "Find suppliers").click();
      }
      const card = b.locator(".matches article").filter({ hasText: this.names[i] });
      await card.getByText("Plan with Scout").click();
      await card.getByText("Create inquiry draft").click();
      await expect(b.getByText(/Question coverage ·/)).toBeVisible();
      await fits(b);
      await b.getByText("Edit questions and disclosure").click();
      for (const k of ["city", "deadline", "specs"]) await b.locator('input[name="' + k + '"]').check();
      await change(b, "Save inquiry revision");
      this.links.push(b.url());
      await this.approve();
    }
  }
  async submit(i: number, second = false) {
    const p = this.seller;
    await this.select(i);
    await p.locator(".scout article a").first().click();
    await expect(p.getByText("Response studio")).toBeVisible();
    await expect(p.locator(".scout")).not.toContainText("45000");
    await change(p, "Accept for review");
    const field = second ? "quantity" : "capacity";
    await p.locator('select[name="' + field + '"]').selectOption("CONFIRMED_BY_SUPPLIER");
    const value = second ? "yes" : i ? "120" : "180";
    const input = p.locator('input[name="' + field + '.value"]');
    await input.fill(value);
    if (!(await p.locator("input[name=include]").isChecked())) {
      await p.getByText("Nonbinding quotation draft").click();
      for (const k of ["include", "structured", "delivered", "remainder"])
        await p.locator("input[name=" + k + "]").check();
    }
    await p.locator("input[name=unitPrice]").fill(i ? "26000" : "29000");
    const date = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
    await p.locator("input[name=end]").fill(date(i || second ? 5 : -1));
    await p.locator("input[name=earliest]").fill(date(3).slice(0, 10));
    await p.locator("input[name=latest]").fill(date(4).slice(0, 10));
    if (i) {
      await button(p, "Add charge or adjustment").click();
      await p.getByLabel("Charge name").fill("freight");
    }
    await change(p, "Save response draft");
    await p.reload();
    await expect(input).toHaveValue(value);
    await button(p, "Preview response").click();
    await fits(p);
    await change(p, "Submit response revision");
    await expect(p.getByText(/PARTIALLY ANSWERED · Delivered/)).toBeVisible();
  }
  async resume() {
    const b = this.buyer,
      p = this.seller;
    await b.goto(this.links[0]);
    await expect(b.getByText(/DISPATCHED · Delivered/)).toBeVisible();
    const unauthorized = await p.goto(this.links[0]);
    expect(unauthorized?.status()).toBe(404);
    await this.submit(0);
    await b.reload();
    await expect(b.getByText(/Notifications · 2 unread/)).toBeVisible();
    for (const event of ["UNDER REVIEW", "RESPONSE RECEIVED"])
      await expect(b.locator(".scout")).toContainText(event);
    await expect(b.getByText(/Unresolved ·/)).toBeVisible();
    await b.getByText("Review delivered cost").press("Enter");
    await expect(b.locator(".pricing")).toContainText("EXPIRED");
    await expect(b.getByText(/No complete eligible price/)).toBeVisible();
    await p.locator("input[name=end]").fill(new Date(Date.now() + 5 * 86400000).toISOString());
    await button(p, "Preview response").click();
    await change(p, "Submit response revision");
  }
  async compareQuotes() {
    const b = this.buyer;
    await b.goto(this.links[0]);
    await b.getByText("Review delivered cost").press("Enter");
    await expect(b.locator(".pricing")).toContainText("₹43,500.00");
    await b.reload();
    await b.getByText("What changed?").press("Enter");
    await expect(b.locator(".pricing")).toContainText("validity");
    await b.getByText("Calculation trace").press("Enter");
    await expect(b.getByText(/Calculated bounds/)).toBeVisible();
    await button(b, "Recheck matching").press("Enter");
    await expect(b.locator(".pricing [role=status]")).toContainText("Changed");
    await fits(b);
    await b.goto(this.links[0]);
    await change(b, "Draft follow-up");
    await this.approve();
    await this.submit(0, true);
    await this.submit(1);
    await b.goto(this.links[0]);
    await button(b, "Reevaluate reviewed answers").click();
    await expect(b.getByText("Changed checks")).toBeVisible();
    await b.goto(this.url + "/inquiries");
    await b.getByRole("link", { name: "Campaign activity · Supplier review" }).first().click();
    const activity = b.locator("section.entry").filter({ hasText: "Campaign activity" });
    for (const name of this.names) await expect(activity).toContainText(name);
    for (const name of this.names) await b.getByLabel("Compare " + name).check();
    const [compared] = await Promise.all([
      b.waitForResponse((r) => r.url().endsWith("/api/scout") && r.request().method() === "POST"),
      button(b, "Compare responses").click(),
    ]);
    expect(compared.status()).toBe(200);
    expect((await compared.json()).length).toBe(2);
    await expect(b.getByText("Response comparison")).toBeVisible();
    await fits(b);
    await b.goto(this.links[1]);
    await b.getByText("Review delivered cost").click();
    await b.getByText("Compare all submitted quotations").click();
    await expect(b.locator(".priceGrid article")).toHaveCount(2);
    await expect(b.locator(".pricing")).toContainText("At least ₹39,000.00");
    await fits(b);
    const freight = b.locator(".priceGrid article").filter({ hasText: this.names[1] });
    await freight.getByText("Draft clarification").press("Enter");
    await expect(b.getByText("Exact recipient preview")).toBeVisible();
    const preview = b.locator("details").filter({ hasText: "Exact recipient preview" }).locator("pre");
    await expect(preview).toContainText(
      "What is the total freight charge to deliver all 150 boxes to Ahmedabad?",
    );
    await expect(preview).not.toContainText("45000");
    await expect(preview).not.toContainText(this.names[0]);
    await b.goto(this.links[0]);
    await change(b, "Close inquiry");
    await expect(b.getByText(/CLOSED · Delivered/)).toBeVisible();
    const n = await this.db.query(
      "select count(*)::int n from inquiry_delivery where recipient=any($1::text[])",
      [this.ids],
    );
    expect(n.rows[0].n).toBe(3);
  }
}
