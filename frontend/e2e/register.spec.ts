import { test, expect } from "@playwright/test";
test.use({ channel: process.env.BROWSER_CHANNEL || "msedge" });
test("separate reviewer publishes and reports a fictional draft", async ({
  page,
}) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(10000);
  const password = process.env.TEST_SECRET;
  test.skip(!password, "Use only an isolated database with test accounts");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", async (d) => {
    if (d.type() === "alert" && !d.message().includes("Draft saved"))
      errors.push(d.message());
    await d.accept("Review test");
  });
  const login = async (role) => {
    await page.goto("http://127.0.0.1:8138/");
    await page.getByPlaceholder("Work email").fill(role + "@example.invalid");
    await page.getByPlaceholder("Password", { exact: true }).fill(password!);
    await page.getByText("Sign in", { exact: true }).click();
    await expect(page.locator("aside")).toBeVisible();
  };
  const open = async (name) => {
    const item = page.locator("aside").getByText(name, { exact: true });
    if (!(await item.isVisible()))
      await item.locator("xpath=ancestor::details").locator("summary").click();
    await item.click();
    await expect(page.locator("h1")).toHaveText(name);
  };
  await login("admin");
  for (const page of [
    "Settings",
    "Companies",
    "Users",
    "Security",
    "Excel import",
  ])
    await open(page);
  await open("New entry");
  await page.locator("select[name=company]").selectOption({ index: 1 });
  await page.locator("[name=amount]").fill("12.50");
  await page.locator("[name=reference]").fill("Fictional demo only");
  await page.getByText("Save draft").click();
  await expect(page.locator("[name=amount]")).toHaveValue("");
  await open("Register");
  await page
    .getByRole("button", { name: "Submit for review", exact: true })
    .first()
    .click();
  await expect(
    page.locator("td").getByText("Submitted", { exact: true }).first(),
  ).toBeVisible();
  await page.getByText("Sign out").click();
  await expect(page.getByText("Sign in")).toBeVisible();
  await login("cfo");
  await expect(
    page.getByRole("link", { name: /^(Forecast|Cash flow)$/ }),
  ).toHaveCount(0);
  await open("Approval Centre");
  await expect(page.getByText("Fictional demo only")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Select eligible" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Select eligible" }).click();
  await page
    .getByRole("button", { name: "Approve and publish (1)", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("1 published");
  await open("Overview");
  await expect(page.locator(".quickStats")).toContainText("12.50");
  await open("Register");
  await expect(
    page.getByText("Reverse", { exact: true }).first(),
  ).toBeVisible();
  for (const name of [
    "Overview",
    "Explorer",
    "Profit & loss",
    "Balances",
    "Reconciliation",
    "Calendar",
    "Alerts",
    "Budget variance",
    "Obligations",
    "Stock history",
    "Periods",
    "Consolidation",
  ])
    await open(name);
  await open("Excel import");
  const upload = () =>
    page
      .getByLabel("Choose file")
      .setInputFiles("../.local/fictional-import.xlsx");
  await upload();
  await expect(
    page.getByText("Company matches", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Submit 2 new records" }).click();
  await expect(page.getByText("2 records imported")).toBeVisible();
  await expect(page.getByText(/Available in reports now/)).toBeVisible();
  await page.getByRole("button", { name: "Choose another file" }).click();
  await upload();
  await expect(
    page.getByText("Already imported", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Submit", exact: true }),
  ).toBeDisabled();
  await page.getByRole("link", { name: /View overview/ }).click();
  await expect(page.getByLabel("Revenue month")).toHaveValue("2024-02");
  await expect(page.locator(".quickStats")).toContainText("20.00");
  await page.getByLabel("Revenue month").selectOption("2024-01");
  await expect(page.locator(".quickStats")).toContainText("15.00");
  await page.getByText("View records", { exact: true }).click();
  await expect(page.getByPlaceholder("Search this month")).toHaveCount(1);
  expect(errors).toEqual([]);
});
